package models

import "time"

type Product struct {
	ID          int64            `json:"id"`
	Name        string           `json:"name"`
	Description string           `json:"description"`
	Category    string           `json:"category"`
	Price       float64          `json:"price"`
	Images      []string         `json:"images"`
	Sizes       []string         `json:"sizes"`
	CreatedAt   time.Time        `json:"created_at"`
	Variants    []ProductVariant `json:"variants,omitempty"`
}

type ProductVariant struct {
	ID            int64  `json:"id"`
	ProductID     int64  `json:"product_id"`
	Color         string `json:"color"`
	StockQuantity int    `json:"stock_quantity"`
}

type CreateProductRequest struct {
	Name        string                 `json:"name"`
	Description string                 `json:"description"`
	Category    string                 `json:"category"`
	Price       float64                `json:"price"`
	Images      []string               `json:"images"`
	Sizes       []string               `json:"sizes"`
	Variants    []CreateVariantRequest `json:"variants"`
}

type CreateVariantRequest struct {
	Color         string `json:"color"`
	StockQuantity int    `json:"stock_quantity"`
}

type UpdateProductRequest struct {
	Name        *string  `json:"name"`
	Description *string  `json:"description"`
	Category    *string  `json:"category"`
	Price       *float64 `json:"price"`
	Images      []string `json:"images"`
	Sizes       []string `json:"sizes"`
}

type UpdateStockRequest struct {
	VariantID     int64 `json:"variant_id"`
	StockQuantity int   `json:"stock_quantity"`
}

var ValidCategories = map[string]bool{
	"PANTS":       true,
	"DRESSES":     true,
	"JACKETS":     true,
	"KNITWEAR":    true,
	"ACCESSORIES": true,
	"TOPS":        true,
	"SKIRTS":      true,
}
