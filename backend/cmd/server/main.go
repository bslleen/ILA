package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/go-chi/httprate"
	"github.com/joho/godotenv"

	"github.com/bslleen/ila-backend/internal/database"
	"github.com/bslleen/ila-backend/internal/handlers"
	authmw "github.com/bslleen/ila-backend/internal/middleware"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("no .env file found, using environment variables")
	}

	db, err := database.Connect()
	if err != nil {
		log.Fatalf("database connection failed: %v", err)
	}
	defer db.Close()
	log.Println("connected to database")

	authH := handlers.NewAuthHandler(db)
	productH := handlers.NewProductHandler(db)
	orderH := handlers.NewOrderHandler(db)
	ownerH := handlers.NewOwnerHandler(db)

	r := chi.NewRouter()

	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Logger)
	r.Use(chimw.Recoverer)
	r.Use(chimw.Timeout(30 * time.Second))

	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"http://localhost:5173", "http://localhost:5174", "http://localhost:5175"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-Request-ID"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Auth — rate limited to 10 req/min per IP.
	r.Route("/auth", func(r chi.Router) {
		r.Use(httprate.LimitByIP(10, time.Minute))
		r.Post("/register", authH.Register)
		r.Post("/login", authH.Login)
	})

	// Public product routes.
	r.Get("/products", productH.List)
	r.Get("/products/{id}", productH.Get)

	// Authenticated user routes.
	r.Group(func(r chi.Router) {
		r.Use(authmw.Authenticate)
		r.Get("/orders/my", orderH.MyOrders)
		r.Post("/orders", orderH.Create)
	})

	// Owner-only routes.
	r.Group(func(r chi.Router) {
		r.Use(authmw.Authenticate)
		r.Use(authmw.RequireOwner)
		r.Post("/products", productH.Create)
		r.Put("/products/{id}", productH.Update)
		r.Delete("/products/{id}", productH.Delete)
		r.Patch("/products/{id}/stock", productH.UpdateStock)
		r.Get("/owner/stock", ownerH.Stock)
		r.Get("/owner/orders", ownerH.Orders)
		r.Patch("/orders/{id}/status", ownerH.UpdateOrderStatus)
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("ILA backend listening on :%s", port)
	if err := http.ListenAndServe(":"+port, r); err != nil {
		log.Fatal(err)
	}
}
