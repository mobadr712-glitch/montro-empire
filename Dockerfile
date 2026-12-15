FROM node:20-alpine
WORKDIR /app
COPY server/ .
ENV PORT=3000
EXPOSE 3000
CMD ["node","server.js"]
