-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: codeta_db
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `codeta_subhead_offices`
--

DROP TABLE IF EXISTS `codeta_subhead_offices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `codeta_subhead_offices` (
  `id` char(36) NOT NULL,
  `route_id` char(36) NOT NULL,
  `branch_id` char(36) NOT NULL,
  `name` varchar(120) NOT NULL,
  `town` varchar(120) DEFAULT NULL,
  `lat` double NOT NULL,
  `lng` double NOT NULL,
  `access_code_hash` char(64) NOT NULL,
  `access_code_salt` char(32) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codeta_subhead_route_unique` (`route_id`),
  KEY `codeta_subhead_branch_fk` (`branch_id`),
  CONSTRAINT `codeta_subhead_branch_fk` FOREIGN KEY (`branch_id`) REFERENCES `codeta_branches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `codeta_subhead_route_fk` FOREIGN KEY (`route_id`) REFERENCES `codeta_routes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `codeta_subhead_offices`
--

LOCK TABLES `codeta_subhead_offices` WRITE;
/*!40000 ALTER TABLE `codeta_subhead_offices` DISABLE KEYS */;
INSERT INTO `codeta_subhead_offices` VALUES ('4b487336-9bb0-4f55-9bfc-b7880ede08d4','8d8458ac-671b-4347-8238-af4233974148','00000000-0000-4000-8000-000000000001','Demo Route Office','Site C, Khayelitsha',-34.0153767,18.6483475,'f69259d6bff9f98b8aff6495871aee39c9a7c0494b330e6928110b70f417cf4d','1a2aa5b3fcda094db542aa753c1bd342','2026-11-25 08:02:21','2026-11-25 08:02:21');
/*!40000 ALTER TABLE `codeta_subhead_offices` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-01  9:09:16
