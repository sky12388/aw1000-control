CC ?= aarch64-linux-gnu-gcc
CFLAGS = -O2 -s -fvisibility=hidden -Wall -Wextra

all: skyosd

skyosd: router/skyosd.c
	$(CC) $(CFLAGS) -o $@ $<

clean:
	rm -f skyosd
