use askama::Template;
use axum::{
    http::StatusCode,
    response::{Html, IntoResponse, Response},
};
use tracing::error;

#[derive(Debug, thiserror::Error)]
pub(crate) enum AppError {
    #[error("Template failed to render")]
    TemplateRender(#[from] askama::Error),

    #[error("There is nothing here")]
    NotFound,
}

#[derive(Debug, Template)]
#[template(path = "pages/error.html")]
struct ErrorTemplate {
    status_code: StatusCode,
    message: String,
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        error!("App error being rendered {:?}", self);

        let status = match &self {
            AppError::TemplateRender(_) => StatusCode::INTERNAL_SERVER_ERROR,
            AppError::NotFound => StatusCode::NOT_FOUND,
        };

        let template = ErrorTemplate {
            status_code: status,
            message: self.to_string(),
        };

        if let Ok(r) = template.render() {
            (status, Html(r)).into_response()
        } else {
            (StatusCode::INTERNAL_SERVER_ERROR, "Something went wrong").into_response()
        }
    }
}
