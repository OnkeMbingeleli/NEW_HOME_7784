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
-- Table structure for table `codeta_route_alerts`
--

DROP TABLE IF EXISTS `codeta_route_alerts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `codeta_route_alerts` (
  `id` char(36) NOT NULL,
  `branch_id` char(36) NOT NULL,
  `marshal_id` char(36) NOT NULL,
  `vehicle_id` char(36) DEFAULT NULL,
  `number_plate` varchar(24) NOT NULL,
  `assigned_route_id` char(36) DEFAULT NULL,
  `attempted_route_id` char(36) NOT NULL,
  `description` text NOT NULL,
  `status` enum('open','acknowledged','resolved') NOT NULL DEFAULT 'open',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `codeta_route_alerts_branch_date` (`branch_id`,`created_at`),
  KEY `codeta_route_alerts_marshal_fk` (`marshal_id`),
  KEY `codeta_route_alerts_vehicle_fk` (`vehicle_id`),
  KEY `codeta_route_alerts_assigned_route_fk` (`assigned_route_id`),
  KEY `codeta_route_alerts_attempted_route_fk` (`attempted_route_id`),
  CONSTRAINT `codeta_route_alerts_assigned_route_fk` FOREIGN KEY (`assigned_route_id`) REFERENCES `codeta_routes` (`id`) ON DELETE SET NULL,
  CONSTRAINT `codeta_route_alerts_attempted_route_fk` FOREIGN KEY (`attempted_route_id`) REFERENCES `codeta_routes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `codeta_route_alerts_branch_fk` FOREIGN KEY (`branch_id`) REFERENCES `codeta_branches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `codeta_route_alerts_marshal_fk` FOREIGN KEY (`marshal_id`) REFERENCES `codeta_profiles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `codeta_route_alerts_vehicle_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `codeta_vehicles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `codeta_route_alerts`
--

LOCK TABLES `codeta_route_alerts` WRITE;
/*!40000 ALTER TABLE `codeta_route_alerts` DISABLE KEYS */;
/*!40000 ALTER TABLE `codeta_route_alerts` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-01  9:09:09
