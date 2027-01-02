FROM node:24-alpine
WORKDIR /app
COPY scripts/serve.mjs scripts/versions.mjs scripts/
COPY web web
RUN node scripts/versions.mjs web
USER node
ENV PORT=8080
CMD ["node", "scripts/serve.mjs"]
