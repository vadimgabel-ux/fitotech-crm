FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
# Ghostscript rasterizes our @react-pdf-output PDF → PNG for the "Print
# direct" path (bypasses macOS Big Sur's cgpdftoraster filter crash).
# gs bundles its own font set, so Helvetica substitution works inside the
# minimal Alpine image where pdftoppm produces text-less output.
RUN apk add --no-cache ghostscript
RUN addgroup -g 1001 -S app && adduser -S app -u 1001 -G app
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build --chown=app:app /app /app
USER app
EXPOSE 3000
# migrate deploy is a no-op without a migrations dir; db push syncs the schema
# (additive only — without --accept-data-loss it refuses destructive changes).
CMD ["sh", "-c", "npx prisma migrate deploy || true; npx prisma db push --skip-generate || true; npm start"]
