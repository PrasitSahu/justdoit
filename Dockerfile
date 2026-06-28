FROM oven/bun:canary-alpine AS app-build
WORKDIR /justdoit/

COPY ./package.json ./bun.lock ./
COPY ./app/package.json ./app/

RUN bun install --frozen-lockfile

COPY ./app/ ./app/
RUN cd app && bun run build

FROM golang:tip-alpine3.24

RUN addgroup justdoit && adduser -S -G justdoit justdoit
USER justdoit

WORKDIR /justdoit

COPY --exclude=app/ . ./
RUN go mod download

COPY --from=app-build ./justdoit/app/dist ./app/dist

RUN go build -o server ./cmd

ENTRYPOINT ["./server"]
