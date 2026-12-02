-- Run once from MySQL Workbench with a database administrator account.
-- The Node migration runner expects this schema to exist already.
-- Collation matches the existing codeta_db dump (MySQL 8.0).
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS codeta_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE codeta_db;
