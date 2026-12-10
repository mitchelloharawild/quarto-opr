# quarto-opr service. See server/README.md.
# Runtime: bare Alpine plus the node binary only (no npm, corepack or yarn; the
# service has no dependencies and Node runs its TypeScript directly).
FROM alpine:3
RUN apk add --no-cache libstdc++ \
 && adduser -D -u 1000 node
COPY --from=node:24-alpine /usr/local/bin/node /usr/local/bin/node
LABEL org.opencontainers.image.source="https://github.com/mitchelloharawild/quarto-opr" \
      org.opencontainers.image.description="quarto-opr service: GitHub sign-in and the review index for open peer review of Quarto papers" \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json ./
COPY src ./src
ENV NODE_ENV=production PORT=8080 NODE_OPTIONS=--disable-warning=ExperimentalWarning
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "src/server.ts"]
