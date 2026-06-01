package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/bslleen/ila-backend/internal/models"
)

type ProductHandler struct {
	db *pgxpool.Pool
}

func NewProductHandler(db *pgxpool.Pool) *ProductHandler {
	return &ProductHandler{db: db}
}

func (h *ProductHandler) List(w http.ResponseWriter, r *http.Request) {
	category := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("category")))

	rows, err := h.db.Query(r.Context(), `
		SELECT id, name, description, category, price, images, sizes, created_at
		FROM products
		WHERE ($1 = '' OR category = $1)
		ORDER BY created_at DESC
	`, category)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var products []models.Product
	var ids []int64

	for rows.Next() {
		var p models.Product
		if err := rows.Scan(&p.ID, &p.Name, &p.Description, &p.Category,
			&p.Price, &p.Images, &p.Sizes, &p.CreatedAt); err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}
		p.Variants = []models.ProductVariant{}
		products = append(products, p)
		ids = append(ids, p.ID)
	}
	if err := rows.Err(); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	if len(products) == 0 {
		writeJSON(w, http.StatusOK, []models.Product{})
		return
	}

	variantRows, err := h.db.Query(r.Context(), `
		SELECT id, product_id, color, stock_quantity
		FROM product_variants
		WHERE product_id = ANY($1)
		ORDER BY product_id, id
	`, ids)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer variantRows.Close()

	index := make(map[int64]int, len(products))
	for i, p := range products {
		index[p.ID] = i
	}

	for variantRows.Next() {
		var v models.ProductVariant
		if err := variantRows.Scan(&v.ID, &v.ProductID, &v.Color, &v.StockQuantity); err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}
		if i, ok := index[v.ProductID]; ok {
			products[i].Variants = append(products[i].Variants, v)
		}
	}
	if err := variantRows.Err(); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, products)
}

func (h *ProductHandler) Get(w http.ResponseWriter, r *http.Request) {
	id, ok := parseIDParam(r)
	if !ok {
		writeError(w, "invalid product id", http.StatusBadRequest)
		return
	}

	var p models.Product
	err := h.db.QueryRow(r.Context(), `
		SELECT id, name, description, category, price, images, sizes, created_at
		FROM products WHERE id = $1
	`, id).Scan(&p.ID, &p.Name, &p.Description, &p.Category, &p.Price, &p.Images, &p.Sizes, &p.CreatedAt)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, "product not found", http.StatusNotFound)
			return
		}
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	rows, err := h.db.Query(r.Context(), `
		SELECT id, product_id, color, stock_quantity
		FROM product_variants WHERE product_id = $1 ORDER BY id
	`, id)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	p.Variants = []models.ProductVariant{}
	for rows.Next() {
		var v models.ProductVariant
		if err := rows.Scan(&v.ID, &v.ProductID, &v.Color, &v.StockQuantity); err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}
		p.Variants = append(p.Variants, v)
	}

	writeJSON(w, http.StatusOK, p)
}

func (h *ProductHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req models.CreateProductRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, "invalid request body", http.StatusBadRequest)
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	req.Category = strings.ToUpper(strings.TrimSpace(req.Category))

	if req.Name == "" {
		writeError(w, "name is required", http.StatusBadRequest)
		return
	}
	if req.Category == "" || !models.ValidCategories[req.Category] {
		writeError(w, "invalid category", http.StatusBadRequest)
		return
	}
	if req.Price <= 0 {
		writeError(w, "price must be greater than zero", http.StatusBadRequest)
		return
	}
	if req.Images == nil {
		req.Images = []string{}
	}
	if len(req.Sizes) == 0 {
		req.Sizes = []string{"XS", "S", "M", "L"}
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context()) //nolint:errcheck

	var p models.Product
	err = tx.QueryRow(r.Context(), `
		INSERT INTO products (name, description, category, price, images, sizes)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, name, description, category, price, images, sizes, created_at
	`, req.Name, req.Description, req.Category, req.Price, req.Images, req.Sizes,
	).Scan(&p.ID, &p.Name, &p.Description, &p.Category, &p.Price, &p.Images, &p.Sizes, &p.CreatedAt)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	p.Variants = []models.ProductVariant{}
	for _, vr := range req.Variants {
		vr.Color = strings.ToUpper(strings.TrimSpace(vr.Color))
		if vr.Color == "" {
			writeError(w, "variant color is required", http.StatusBadRequest)
			return
		}
		if vr.StockQuantity < 0 {
			writeError(w, "stock quantity cannot be negative", http.StatusBadRequest)
			return
		}
		var v models.ProductVariant
		err = tx.QueryRow(r.Context(), `
			INSERT INTO product_variants (product_id, color, stock_quantity)
			VALUES ($1, $2, $3)
			RETURNING id, product_id, color, stock_quantity
		`, p.ID, vr.Color, vr.StockQuantity,
		).Scan(&v.ID, &v.ProductID, &v.Color, &v.StockQuantity)
		if err != nil {
			writeError(w, "internal server error", http.StatusInternalServerError)
			return
		}
		p.Variants = append(p.Variants, v)
	}

	if err := tx.Commit(r.Context()); err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusCreated, p)
}

func (h *ProductHandler) Update(w http.ResponseWriter, r *http.Request) {
	id, ok := parseIDParam(r)
	if !ok {
		writeError(w, "invalid product id", http.StatusBadRequest)
		return
	}

	var req models.UpdateProductRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if req.Name != nil {
		*req.Name = strings.TrimSpace(*req.Name)
		if *req.Name == "" {
			writeError(w, "name cannot be empty", http.StatusBadRequest)
			return
		}
	}
	if req.Category != nil {
		*req.Category = strings.ToUpper(strings.TrimSpace(*req.Category))
		if !models.ValidCategories[*req.Category] {
			writeError(w, "invalid category", http.StatusBadRequest)
			return
		}
	}
	if req.Price != nil && *req.Price <= 0 {
		writeError(w, "price must be greater than zero", http.StatusBadRequest)
		return
	}

	var p models.Product
	err := h.db.QueryRow(r.Context(), `
		UPDATE products SET
			name        = COALESCE($2, name),
			description = COALESCE($3, description),
			category    = COALESCE($4, category),
			price       = COALESCE($5, price),
			images      = COALESCE($6, images),
			sizes       = COALESCE($7, sizes)
		WHERE id = $1
		RETURNING id, name, description, category, price, images, sizes, created_at
	`, id, req.Name, req.Description, req.Category, req.Price, req.Images, req.Sizes,
	).Scan(&p.ID, &p.Name, &p.Description, &p.Category, &p.Price, &p.Images, &p.Sizes, &p.CreatedAt)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, "product not found", http.StatusNotFound)
			return
		}
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, p)
}

func (h *ProductHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := parseIDParam(r)
	if !ok {
		writeError(w, "invalid product id", http.StatusBadRequest)
		return
	}

	tag, err := h.db.Exec(r.Context(), `DELETE FROM products WHERE id = $1`, id)
	if err != nil {
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, "product not found", http.StatusNotFound)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *ProductHandler) UpdateStock(w http.ResponseWriter, r *http.Request) {
	id, ok := parseIDParam(r)
	if !ok {
		writeError(w, "invalid product id", http.StatusBadRequest)
		return
	}

	var req models.UpdateStockRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if req.VariantID <= 0 {
		writeError(w, "variant_id is required", http.StatusBadRequest)
		return
	}
	if req.StockQuantity < 0 {
		writeError(w, "stock quantity cannot be negative", http.StatusBadRequest)
		return
	}

	var v models.ProductVariant
	err := h.db.QueryRow(r.Context(), `
		UPDATE product_variants
		SET stock_quantity = $3
		WHERE id = $2 AND product_id = $1
		RETURNING id, product_id, color, stock_quantity
	`, id, req.VariantID, req.StockQuantity,
	).Scan(&v.ID, &v.ProductID, &v.Color, &v.StockQuantity)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, "variant not found", http.StatusNotFound)
			return
		}
		writeError(w, "internal server error", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, v)
}
