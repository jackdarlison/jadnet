use std::sync::Arc;

use anyhow::Ok;
use axum::{
    Router,
    routing::{get, post},
};
use tokio::sync::Mutex;
use tracing::info;

use crate::{
    app_error::AppError,
    repository::{blog_repository::BlogRepository, fs_blog_repository::FsBlogRepository},
    routes::{
        blog::blog,
        components::post_list::post_list,
        home::home,
        post::post_template,
        projects::{
            asteroids::asteroids, cellular_automaton::cellular_automaton, life::life, projects,
        },
    },
};

mod app_error;
mod models;
mod repository;
mod routes;

#[derive(Debug, Clone)]
struct AppState<BR: BlogRepository> {
    blog_repository: Arc<Mutex<BR>>,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let subscriber = tracing_subscriber::FmtSubscriber::builder()
        .with_max_level(tracing::Level::DEBUG)
        .finish();
    tracing::subscriber::set_global_default(subscriber).expect("Setting default subscriber failed");

    let blog_repository = FsBlogRepository::new().await?;
    let state = AppState {
        blog_repository: Arc::new(Mutex::new(blog_repository)),
    };

    let hx_router = Router::new().route("/post_list", post(post_list));

    let projects_router = Router::new()
        .route("/", get(projects))
        .route("/asteroids", get(asteroids))
        .route("/cellular_automaton", get(cellular_automaton))
        .route("/life", get(life));

    let router = Router::new()
        .route("/", get(home))
        .route("/blog", get(blog))
        .route("/blog/{slug}", get(post_template))
        .nest("/projects", projects_router)
        .nest("/hx", hx_router)
        .with_state(state)
        .nest_service("/static", tower_http::services::ServeDir::new("static"))
        .nest_service("/content", tower_http::services::ServeDir::new("content"))
        .fallback(async || AppError::NotFound);

    let addr = "0.0.0.0:80";

    info!("Starting server on {addr}");

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, router).await?;

    Ok(())
}
