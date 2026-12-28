# Stage 1: Build de la aplicación con Node 20
FROM node:22-alpine AS builder

WORKDIR /app

# Instalar dependencias
COPY package.json package-lock.json* ./
RUN npm install

# Copiar código fuente
COPY . .

# Variables de entorno requeridas en tiempo de build para Vite (Easypanel Build Args)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

# Compilar bundle de producción
RUN npm run build

# Stage 2: Servidor web Nginx para archivos estáticos (SPA)
FROM nginx:alpine

# Copiar configuración personalizada de Nginx con soporte SPA
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copiar build compilado desde la etapa builder
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
