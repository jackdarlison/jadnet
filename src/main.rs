use tracing::info;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let log_level = jadnet::parse_log_level(&std::env::var("WEBSITE_LOG_LEVEL")?)?;

    let subscriber = tracing_subscriber::FmtSubscriber::builder()
        .with_max_level(log_level)
        .finish();
    tracing::subscriber::set_global_default(subscriber).expect("Setting default subscriber failed");

    let router = jadnet::app("static");

    let port = std::env::var("WEBSITE_PORT").unwrap_or_else(|_| "80".to_string());
    let addr = format!("0.0.0.0:{port}");

    info!("Starting server on {addr}");

    let listener = tokio::net::TcpListener::bind(&addr).await?;

    axum::serve(listener, router).await?;

    Ok(())
}
