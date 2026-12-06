use anyhow::{Ok, anyhow};
use axum::{Router, routing::get};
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

    let router = Router::new()
        .route("/", get(home))
        .nest("/projects", projects_router)
        .nest_service("/static", tower_http::services::ServeDir::new("static"))
        .fallback(async || AppError::NotFound);

    let addr = "0.0.0.0:80";

    info!("Starting server on {addr}");

    let listener = tokio::net::TcpListener::bind(addr).await?;

    axum::serve(listener, router).await?;

    Ok(())
}
