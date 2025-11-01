use askama::Template;
use axum::response::{Html, IntoResponse};

use crate::app_error::AppError;

#[derive(Template)]
#[template(path = "pages/projects/cellular_automaton.html")]
struct CellularAutomatonTemplate {}

pub(crate) async fn cellular_automaton() -> Result<impl IntoResponse, AppError> {
    Ok(Html(CellularAutomatonTemplate {}.render()?))
}
