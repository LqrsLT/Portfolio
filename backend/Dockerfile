# Use the official Rust image as the build environment
FROM rust:1.76 as builder
WORKDIR /app
COPY . .
RUN cargo build --release

# Use a minimal base image for the runtime
FROM debian:buster-slim
WORKDIR /app
COPY --from=builder /app/target/release/backend /app/backend
EXPOSE 8080
CMD ["/app/backend"]
