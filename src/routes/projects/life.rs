use askama::Template;
use axum::response::{Html, IntoResponse};

use crate::app_error::AppError;

#[derive(Template)]
#[template(path = "pages/projects/life.html")]
struct LifeTemplate {}

pub(crate) async fn life() -> Result<impl IntoResponse, AppError> {
    Ok(Html(LifeTemplate {}.render()?))
}
