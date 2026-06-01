package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/bslleen/ila-backend/internal/models"
)

type OwnerHandler struct {
	db *pgxpool.Pool
}

func NewOwnerHandler(db *pgxpool.Pool) *OwnerHandler {
	return &OwnerHandler{db: db}
}

// Stock returns every product with variants and current stock quantities.
func (h *OwnerHandler) Stock(w http.ResponseWriter, r *http.Request) {
	rows, err := h.db.Query(r.Context(), `
		SELECT p.id, p.name, p.description, p.category, p.price, p.images, p.sizes, p.created_at,
		       pv.id, pv.color, pv.stock_quantity
		FROM products p
		LEFT JOIN product_variants pv ON p.id = pv.product_id
		ORDER BY p.id DESC, pv.id ASC
	`)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	productMap := make(map[int64]*models.Product)
	var productIDs []int64

	for rows.Next() {
		var p models.Product
		var variantID *int64
		var color *string
		var stock *int

		if err := rows.Scan(
			&p.ID, &p.Name, &p.Description, &p.Category, &p.Price, &p.Images, &p.Sizes, &p.CreatedAt,
			&variantID, &color, &stock,
		); err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}

		if _, exists := productMap[p.ID]; !exists {
			p.Variants = []models.ProductVariant{}
			productMap[p.ID] = &p
			productIDs = append(productIDs, p.ID)
		}

		if variantID != nil {
			productMap[p.ID].Variants = append(productMap[p.ID].Variants, models.ProductVariant{
				ID:            *variantID,
				ProductID:     p.ID,
				Color:         *color,
				StockQuantity: *stock,
			})
		}
	}
	if err := rows.Err(); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	products := make([]models.Product, 0, len(productIDs))
	for _, id := range productIDs {
		products = append(products, *productMap[id])
	}

	writeJSON(w, http.StatusOK, products)
}

// Orders returns all orders with user email and item details.
func (h *OwnerHandler) Orders(w http.ResponseWriter, r *http.Request) {
	rows, err := h.db.Query(r.Context(), `
		SELECT o.id, o.user_id, o.status, o.total, o.created_at,
		       u.email,
		       oi.id, oi.product_id, oi.variant_id, oi.quantity, oi.price,
		       p.name, pv.color
		FROM orders o
		JOIN users u ON o.user_id = u.id
		LEFT JOIN order_items oi ON o.id = oi.order_id
		LEFT JOIN products p ON oi.product_id = p.id
		LEFT JOIN product_variants pv ON oi.variant_id = pv.id
		ORDER BY o.created_at DESC, oi.id ASC
	`)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	orderMap := make(map[int64]*models.OrderWithUser)
	var orderIDs []int64

	for rows.Next() {
		var o models.OrderWithUser
		var itemID, productID, variantID *int64
		var qty *int
		var price *float64
		var productName, color *string

		if err := rows.Scan(
			&o.ID, &o.UserID, &o.Status, &o.Total, &o.CreatedAt,
			&o.UserEmail,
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
				ProductName: derefString(productName),
				Color:       derefString(color),
			})
		}
	}
	if err := rows.Err(); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	orders := make([]models.OrderWithUser, 0, len(orderIDs))
	for _, id := range orderIDs {
		orders = append(orders, *orderMap[id])
	}

	writeJSON(w, http.StatusOK, orders)
}

// UpdateOrderStatus changes the status of any order.
func (h *OwnerHandler) UpdateOrderStatus(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, "invalid order id", http.StatusBadRequest)
		return
	}

	var req models.UpdateOrderStatusRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, "invalid request body", http.StatusBadRequest)
		return
	}

	valid := map[models.OrderStatus]bool{
		models.OrderPending:   true,
		models.OrderConfirmed: true,
		models.OrderShipped:   true,
		models.OrderDelivered: true,
		models.OrderCancelled: true,
	}
	if !valid[req.Status] {
		writeError(w, "invalid status", http.StatusBadRequest)
		return
	}

	var o models.Order
	err = h.db.QueryRow(r.Context(), `
		UPDATE orders SET status = $2 WHERE id = $1
		RETURNING id, user_id, status, total, created_at
	`, id, req.Status).Scan(&o.ID, &o.UserID, &o.Status, &o.Total, &o.CreatedAt)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, "order not found", http.StatusNotFound)
			return
		}
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, o)
}

func derefString(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
