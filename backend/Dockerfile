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

# Pinned, so a rebuild gets the toolchain the last one used instead of whatever
# vcpkg is at that day. Tag 2026.07.29 is c76c06644034521fb761a39f8f52d8e87d1103d5.
ARG VCPKG_TAG=2026.07.29
RUN git clone --depth 1 --branch ${VCPKG_TAG} https://github.com/microsoft/vcpkg.git \
    && cd vcpkg && ./bootstrap-vcpkg.sh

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
