-- Roda uma vez, como administrador do banco:  sudo mariadb < db/criar-bancos.sql
-- Cria o banco do app, o banco dos testes e um usuário que só enxerga os dois.
CREATE DATABASE IF NOT EXISTS planner;
CREATE DATABASE IF NOT EXISTS planner_test;
CREATE USER IF NOT EXISTS 'planner'@'localhost' IDENTIFIED BY 'planner';
GRANT ALL PRIVILEGES ON planner.* TO 'planner'@'localhost';
GRANT ALL PRIVILEGES ON planner_test.* TO 'planner'@'localhost';
