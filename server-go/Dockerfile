FROM golang:1.22-alpine AS builder
WORKDIR /src
COPY go.mod ./
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/roomd ./cmd/roomd

FROM scratch
COPY --from=builder /out/roomd /roomd
EXPOSE 3002
ENV ROOMD_ADDR=:3002
ENV MAX_PLAYERS_PER_ROOM=64
ENTRYPOINT ["/roomd"]
