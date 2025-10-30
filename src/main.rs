use anyhow::Ok;
use axum::{Router, routing::get};
use tracing::info;

use crate::{app_error::AppError, routes::{home::home, projects::{asteroids::asteroids, cellular_automaton::cellular_automaton, life::life, projects}}};

mod routes;
mod app_error;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let subscriber = tracing_subscriber::FmtSubscriber::builder()
        .with_max_level(tracing::Level::DEBUG)
        .finish();
    tracing::subscriber::set_global_default(subscriber).expect("Setting default subscriber failed");

    // define the website
    // let hx_router = Router::new()
        // .route("/post_list", axum::routing::post(post_list));

    let projects_router = Router::new()
        .route("/", get(projects))
        .route("/asteroids", get(asteroids))
        .route("/cellular_automaton", get(cellular_automaton))
        .route("/life", get(life));

    let router = Router::new()
        .route("/", get(home))
        // .route("/blog", get(blog))
        // .route("/blog/:title", get(post))
        .nest("/projects", projects_router)
        // .nest("/hx", hx_router)
        .nest_service("/static", tower_http::services::ServeDir::new("static"))
        .fallback(async || AppError::NotFound); 

    let addr = "0.0.0.0:80";

    info!("Starting server on {addr}");

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, router).await?;

    Ok(())
}
