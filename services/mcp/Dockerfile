FROM node:22-alpine

WORKDIR /workspace

RUN npm install -g pnpm@10.0.0

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/schema/package.json packages/schema/package.json
COPY services/mcp/package.json services/mcp/package.json

RUN pnpm install --filter @signalpilot/mcp...

COPY packages/schema packages/schema
COPY services/mcp services/mcp

CMD ["pnpm", "--filter", "@signalpilot/mcp", "start"]
