use askama::Template;
use axum::response::{Html, IntoResponse};

use crate::app_error::AppError;

#[derive(Template)]
#[template(path = "pages/projects/asteroids.html")]
struct AsteroidsTemplate {}

pub(crate) async fn asteroids() -> Result<impl IntoResponse, AppError> {
    Ok(Html(AsteroidsTemplate {}.render()?))
}
