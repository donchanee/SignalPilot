FROM node:22-alpine

WORKDIR /workspace

RUN npm install -g pnpm@10.0.0

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/agent/package.json packages/agent/package.json
COPY packages/schema/package.json packages/schema/package.json
COPY packages/query/package.json packages/query/package.json
COPY services/api/package.json services/api/package.json

RUN pnpm install --filter @signalpilot/api...

COPY packages/agent packages/agent
COPY packages/schema packages/schema
COPY packages/query packages/query
COPY services/api services/api

EXPOSE 4000

CMD ["pnpm", "--filter", "@signalpilot/api", "start"]
