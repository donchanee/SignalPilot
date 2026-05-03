FROM node:22-alpine

WORKDIR /app

COPY examples/demo-app/package.json ./package.json
COPY examples/demo-app/tsconfig.json ./tsconfig.json
COPY examples/demo-app/src ./src

RUN npm install

EXPOSE 8080

CMD ["npm", "run", "dev"]
