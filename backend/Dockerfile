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

# Copy vcpkg and install dependencies
COPY vcpkg/ vcpkg/
COPY vcpkg.json CMakeLists.txt CMakePresets.json ./

# Bootstrap vcpkg
RUN cd vcpkg && ./bootstrap-vcpkg.sh

# Copy source code
COPY src/ src/

# Build the project
RUN cmake -B build \
    -DCMAKE_TOOLCHAIN_FILE=/app/vcpkg/scripts/buildsystems/vcpkg.cmake \
    -DCMAKE_BUILD_TYPE=Release \
    -G "Unix Makefiles" \
    && cmake --build build --config Release

# Runtime stage
FROM ubuntu:24.04

RUN apt-get update && apt-get install -y \
    libpq5 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=builder /app/build/main .

EXPOSE 5000

CMD ["./main"]
