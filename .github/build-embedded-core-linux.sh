#!/usr/bin/env bash
set -euxo pipefail

export PATH="/opt/rust-toolchain/bin:$PATH"
export CARGO_HOME=/work/.cargo-home

case "$(uname -m)" in
  x86_64)
    openssl_target=linux-x86_64
    core_name=nexus-linux-x64
    arch_args=()
    ;;
  aarch64)
    openssl_target=linux-aarch64
    core_name=nexus-linux-arm64
    arch_args=(ARM64=1 ARM64_FLAGS=-march=armv8-a)
    ;;
  *)
    echo "Unsupported build architecture" >&2
    exit 1
    ;;
esac

yum install -y perl-core zlib-static
curl -fsSL -o /tmp/db.tar.gz https://download.oracle.com/berkeley-db/db-5.3.28.tar.gz
echo 'e0a992d740709892e81f9d93f06daf305cf73fb81b545afe72478043172c3628  /tmp/db.tar.gz' | sha256sum -c
tar -xf /tmp/db.tar.gz -C /tmp
sed -i 's/__atomic_compare_exchange/__atomic_compare_exchange_db/g' /tmp/db-5.3.28/src/dbinc/atomic.h
if [[ "$core_name" == nexus-linux-arm64 ]]; then
  config_base=https://raw.githubusercontent.com/gcc-mirror/gcc/c891d8dc23e1a46ad9f3e757d09e57b500d40044
  curl -fsSL "$config_base/config.guess" -o /tmp/db-5.3.28/dist/config.guess
  curl -fsSL "$config_base/config.sub" -o /tmp/db-5.3.28/dist/config.sub
  echo '7d1e3c79b86de601c3a0457855ab854dffd15163f53c91edac54a7be2e9c931b  /tmp/db-5.3.28/dist/config.guess' | sha256sum -c
  echo '71b8d73e46e0c31b1dc91ba5306f5ef0af009273b3bb283f31d8dad69666fa9e  /tmp/db-5.3.28/dist/config.sub' | sha256sum -c
fi
cd /tmp/db-5.3.28/build_unix
../dist/configure --prefix=/tmp/bdb --enable-cxx --disable-shared --enable-static
make -j2
make install

curl -fsSL -o /tmp/openssl.tar.gz https://github.com/openssl/openssl/releases/download/openssl-3.5.9/openssl-3.5.9.tar.gz
echo '603f5602e2eef00d77fbd429d34dcd5822bb301757a1bc9cdb24c670f1eb859a  /tmp/openssl.tar.gz' | sha256sum -c
tar -xf /tmp/openssl.tar.gz -C /tmp
cd /tmp/openssl-3.5.9
./Configure "$openssl_target" no-shared --prefix=/tmp/ssl --libdir=lib
make -j2
make install_sw

cd /work/core-source
make -f makefile.cli -j2 \
  "${arch_args[@]}" \
  MINING_NOISE=1 \
  BDB_INCLUDE_PATH=/tmp/bdb/include \
  BDB_LIB_PATH=/tmp/bdb/lib \
  OPENSSL_INCLUDE_PATH=/tmp/ssl/include \
  OPENSSL_LIB_PATH=/tmp/ssl/lib \
  LIBS='/tmp/bdb/lib/libdb_cxx.a /tmp/ssl/lib/libssl.a /tmp/ssl/lib/libcrypto.a -ldl -lpthread -Wl,-Bstatic -lz -Wl,-Bdynamic' \
  LDFLAGS='-static-libstdc++ -static-libgcc'
cargo test --locked --manifest-path src/LLP/mining-noise/Cargo.toml
make -f makefile.cli "${arch_args[@]}" MINING_NOISE=1 test-mining-noise-socket
mkdir -p core
cp nexus "core/$core_name"
file "core/$core_name"
ldd "core/$core_name"
strings "core/$core_name" | grep -E '^GLIBC_[0-9]' | sort -Vu | tail -1
