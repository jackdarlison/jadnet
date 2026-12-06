use anyhow::{Ok, anyhow};
use axum::{
    Router,
    http::{HeaderValue, header},
    routing::get,
};
use tower_http::{
    compression::CompressionLayer, services::ServeDir, set_header::SetResponseHeaderLayer,
};
use tracing::info;

use crate::{
    app_error::AppError,
    routes::{
        home::home,
        projects::{
            asteroids::asteroids, cellular_automaton::cellular_automaton, life::life, projects,
        },
    },
};

mod app_error;
mod routes;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let log_level = match std::env::var("WEBSITE_LOG_LEVEL")?.to_lowercase().as_str() {
        "debug" => Ok(tracing::Level::DEBUG),
        "warn" => Ok(tracing::Level::WARN),
        "info" => Ok(tracing::Level::INFO),
        "trace" => Ok(tracing::Level::TRACE),
        "error" => Ok(tracing::Level::ERROR),
        _ => Err(anyhow!("Invalid WEBSITE_LOG_LEVEL")),
    }?;

    let subscriber = tracing_subscriber::FmtSubscriber::builder()
        .with_max_level(log_level)
        .finish();
    tracing::subscriber::set_global_default(subscriber).expect("Setting default subscriber failed");

    let projects_router = Router::new()
        .route("/", get(projects))
        .route("/asteroids", get(asteroids))
        .route("/cellular_automaton", get(cellular_automaton))
        .route("/life", get(life));

    // Serves `<file>.br` / `<file>.gz` when present and accepted (built in the dockerfile).
    // Asset names aren't fingerprinted, so browsers must revalidate (cheap 304 via Last-Modified)
    // rather than cache blindly, otherwise a deploy could pair new HTML with stale CSS/wasm.
    let static_router = Router::new()
        .fallback_service(ServeDir::new("static").precompressed_br().precompressed_gzip())
        .layer(SetResponseHeaderLayer::overriding(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, no-cache"),
        ))
        // ServeDir doesn't add this for precompressed files; caches need it to key on encoding.
        .layer(SetResponseHeaderLayer::if_not_present(
            header::VARY,
            HeaderValue::from_static("accept-encoding"),
        ));

    let router = Router::new()
        .route("/", get(home))
        .nest("/projects", projects_router)
        .nest("/static", static_router)
        .fallback(async || AppError::NotFound)
        // Compresses pages and anything without a precompressed variant.
        // Responses that are already encoded are left untouched.
        .layer(CompressionLayer::new());

    let port = std::env::var("WEBSITE_PORT").unwrap_or_else(|_| "80".to_string());
    let addr = format!("0.0.0.0:{port}");

    info!("Starting server on {addr}");

    let listener = tokio::net::TcpListener::bind(&addr).await?;

    axum::serve(listener, router).await?;

    Ok(())
}
