FROM node:22-slim
WORKDIR /app
# Railway passes the service variable SERVICE_GROUP to the build
ARG SERVICE_GROUP
COPY . .
RUN node deploy/group.mjs build
ENV NODE_ENV=production
CMD ["node", "deploy/group.mjs", "start"]
