FROM node:24-alpine as development

WORKDIR /usr/src/app

COPY package*.json ./
RUN chown -R node:node /usr/src/app
USER node
RUN npm install

COPY --chown=node:node . .

RUN npm run build api-gateway