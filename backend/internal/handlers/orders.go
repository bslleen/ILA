package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	mw "github.com/bslleen/ila-backend/internal/middleware"
	"github.com/bslleen/ila-backend/internal/models"
)

type OrderHandler struct {
	db *pgxpool.Pool
}

func NewOrderHandler(db *pgxpool.Pool) *OrderHandler {
	return &OrderHandler{db: db}
}

func (h *OrderHandler) MyOrders(w http.ResponseWriter, r *http.Request) {
	userID := mw.GetUserID(r)

	rows, err := h.db.Query(r.Context(), `
		SELECT o.id, o.user_id, o.status, o.total, o.created_at,
		       oi.id, oi.product_id, oi.variant_id, oi.quantity, oi.price,
		       p.name, pv.color
		FROM orders o
		LEFT JOIN order_items oi ON o.id = oi.order_id
		LEFT JOIN products p     ON oi.product_id = p.id
		LEFT JOIN product_variants pv ON oi.variant_id = pv.id
		WHERE o.user_id = $1
		ORDER BY o.created_at DESC, oi.id ASC
	`, userID)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	orderMap := make(map[int64]*models.Order)
	var orderIDs []int64

	for rows.Next() {
		var o models.Order
		var itemID, productID, variantID *int64
		var qty *int
		var price *float64
		var productName, color *string

		if err := rows.Scan(
			&o.ID, &o.UserID, &o.Status, &o.Total, &o.CreatedAt,
			&itemID, &productID, &variantID, &qty, &price,
			&productName, &color,
		); err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}

		if _, exists := orderMap[o.ID]; !exists {
			o.Items = []models.OrderItem{}
			orderMap[o.ID] = &o
			orderIDs = append(orderIDs, o.ID)
		}

		if itemID != nil {
			orderMap[o.ID].Items = append(orderMap[o.ID].Items, models.OrderItem{
				ID:          *itemID,
				OrderID:     o.ID,
				ProductID:   *productID,
				VariantID:   *variantID,
				Quantity:    *qty,
				Price:       *price,
				ProductName: derefStr(productName),
				Color:       derefStr(color),
			})
		}
	}
	if err := rows.Err(); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	orders := make([]models.Order, 0, len(orderIDs))
	for _, id := range orderIDs {
		orders = append(orders, *orderMap[id])
	}

	writeJSON(w, http.StatusOK, orders)
}

func (h *OrderHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := mw.GetUserID(r)

	var req models.CreateOrderRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if len(req.Items) == 0 {
		writeError(w, "order must contain at least one item", http.StatusBadRequest)
		return
	}
	for _, item := range req.Items {
		if item.ProductID <= 0 || item.VariantID <= 0 {
			writeError(w, "product_id and variant_id must be positive", http.StatusBadRequest)
			return
		}
		if item.Quantity <= 0 {
			writeError(w, "quantity must be at least 1", http.StatusBadRequest)
			return
		}
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context()) //nolint:errcheck

	// Resolve prices and validate stock, locking variant rows for the duration.
	type resolvedItem struct {
		req   models.CreateOrderItemRequest
		price float64
	}
	resolved := make([]resolvedItem, 0, len(req.Items))
	var total float64

	for _, item := range req.Items {
		// Fetch product price.
		var price float64
		err := tx.QueryRow(r.Context(),
			`SELECT price FROM products WHERE id = $1`, item.ProductID,
		).Scan(&price)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				writeError(w, fmt.Sprintf("product %d not found", item.ProductID), http.StatusBadRequest)
				return
			}
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}

		// Lock variant row and check stock.
		var stock int
		err = tx.QueryRow(r.Context(),
			`SELECT stock_quantity FROM product_variants
			 WHERE id = $1 AND product_id = $2 FOR UPDATE`,
			item.VariantID, item.ProductID,
		).Scan(&stock)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				writeError(w, fmt.Sprintf("variant %d not found", item.VariantID), http.StatusBadRequest)
				return
			}
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}
		if stock < item.Quantity {
			writeError(w, fmt.Sprintf("insufficient stock for variant %d (available: %d)", item.VariantID, stock), http.StatusConflict)
			return
		}

		// Decrement stock.
		if _, err = tx.Exec(r.Context(),
			`UPDATE product_variants SET stock_quantity = stock_quantity - $1 WHERE id = $2`,
			item.Quantity, item.VariantID,
		); err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}

		total += price * float64(item.Quantity)
		resolved = append(resolved, resolvedItem{req: item, price: price})
	}

	// Insert order.
	var orderID int64
	if err := tx.QueryRow(r.Context(),
		`INSERT INTO orders (user_id, status, total) VALUES ($1, 'pending', $2) RETURNING id`,
		userID, total,
	).Scan(&orderID); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	// Insert order items.
	items := make([]models.OrderItem, 0, len(resolved))
	for _, ri := range resolved {
		var oi models.OrderItem
		if err := tx.QueryRow(r.Context(),
			`INSERT INTO order_items (order_id, product_id, variant_id, quantity, price)
			 VALUES ($1, $2, $3, $4, $5)
			 RETURNING id, order_id, product_id, variant_id, quantity, price`,
			orderID, ri.req.ProductID, ri.req.VariantID, ri.req.Quantity, ri.price,
		).Scan(&oi.ID, &oi.OrderID, &oi.ProductID, &oi.VariantID, &oi.Quantity, &oi.Price); err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}
		items = append(items, oi)
	}

	if err := tx.Commit(r.Context()); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusCreated, models.Order{
		ID:     orderID,
		UserID: userID,
		Status: models.OrderPending,
		Total:  total,
		Items:  items,
	})
}

func derefStr(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
