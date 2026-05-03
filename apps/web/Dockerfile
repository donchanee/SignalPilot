FROM node:22-alpine

WORKDIR /workspace

RUN npm install -g pnpm@10.0.0

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/schema/package.json packages/schema/package.json
COPY apps/web/package.json apps/web/package.json

RUN pnpm install --filter @signalpilot/web...

COPY packages/schema packages/schema
COPY apps/web apps/web

EXPOSE 3000

CMD ["pnpm", "--filter", "@signalpilot/web", "dev"]
