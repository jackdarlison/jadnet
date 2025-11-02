use std::{env, net::SocketAddr};

use axum::{
    extract::{ConnectInfo, Request},
    http::StatusCode,
    middleware::Next,
    response::Response,
};
use tracing::{debug, error, info};

pub async fn check_local_addr(
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    request: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    debug!("Admin route attempt from: {}", addr);

    if !is_local_addr(addr) {
        info!("Forbidden admin access from: {}", addr);
        return Err(StatusCode::FORBIDDEN);
    }

    Ok(next.run(request).await)
}

fn is_local_addr(addr: SocketAddr) -> bool {
    match addr.ip() {
        std::net::IpAddr::V4(ipv4_addr) => {
            ipv4_addr.is_loopback()
                || ipv4_addr.is_private()
                || ipv4_addr.octets() == [172, 17, 0, 1] // Docker bridge
        }
        std::net::IpAddr::V6(ipv6_addr) => ipv6_addr.is_loopback(),
    }
}

pub async fn check_admin_auth(request: Request, next: Next) -> Result<Response, StatusCode> {
    let Ok(admin_key) = env::var("WEBSITE_ADMIN_KEY") else {
        error!("No WEBSITE_ADMIN_KEY defined!");
        return Err(StatusCode::INTERNAL_SERVER_ERROR);
    };

    if let Some(header_key) = request.headers().get("x-admin-key") {
        if let Ok(header_key_str) = header_key.to_str() {
            if admin_key == header_key_str {
                return Ok(next.run(request).await);
            }
        }
    }

    error!("Invalid or missing x-admin-key");
    Err(StatusCode::FORBIDDEN)
}
