FROM ubuntu:24.04 AS builder

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    ninja-build \
    git \
    curl \
    zip \
    unzip \
    tar \
    pkg-config \
    python3 \
    libpq-dev \
    linux-libc-dev \
    bison \
    flex \
    autoconf \
    autoconf-archive \
    libtool \
    automake \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Clone and bootstrap vcpkg
RUN git clone https://github.com/microsoft/vcpkg.git && cd vcpkg && ./bootstrap-vcpkg.sh

COPY vcpkg.json CMakeLists.txt CMakePresets.json ./

# Copy source code. The tests are copied because cmake needs their sources to
# exist to configure, but the image only ever builds the server.
COPY src/ src/
COPY tests/ tests/

# Build the project
RUN cmake -B build \
    -DCMAKE_TOOLCHAIN_FILE=/app/vcpkg/scripts/buildsystems/vcpkg.cmake \
    -DCMAKE_BUILD_TYPE=Release \
    -G "Unix Makefiles" \
    && cmake --build build --config Release --target main

# Runtime stage
FROM ubuntu:24.04

RUN apt-get update && apt-get install -y \
    libpq5 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=builder /app/build/main .

EXPOSE 5000

CMD ["./main"]
