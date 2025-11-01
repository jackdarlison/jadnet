use askama::Template;
use axum::response::{Html, IntoResponse};

use crate::app_error::AppError;

#[derive(Template)]
#[template(path = "pages/home.html")]
struct HomeTemplate {}

pub(crate) async fn home() -> Result<impl IntoResponse, AppError> {
    Ok(Html(HomeTemplate {}.render()?))
}
