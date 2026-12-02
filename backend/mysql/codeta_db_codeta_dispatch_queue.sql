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
-- Table structure for table `codeta_dispatch_queue`
--

DROP TABLE IF EXISTS `codeta_dispatch_queue`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `codeta_dispatch_queue` (
  `id` char(36) NOT NULL,
  `branch_id` char(36) NOT NULL,
  `route_id` char(36) NOT NULL,
  `rank_id` char(36) NOT NULL,
  `operating_date` date NOT NULL,
  `queue_number` int unsigned NOT NULL,
  `vehicle_id` char(36) NOT NULL,
  `number_plate` varchar(24) NOT NULL,
  `registered_by` char(36) NOT NULL,
  `status` enum('waiting','away','loaded','removed') NOT NULL DEFAULT 'waiting',
  `overtaken_count` tinyint unsigned NOT NULL DEFAULT '0',
  `registered_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codeta_queue_position` (`branch_id`,`route_id`,`rank_id`,`operating_date`,`queue_number`),
  KEY `codeta_queue_active` (`branch_id`,`route_id`,`rank_id`,`operating_date`,`status`,`queue_number`),
  KEY `codeta_queue_vehicle` (`vehicle_id`,`operating_date`,`status`),
  KEY `codeta_queue_route_fk` (`route_id`),
  KEY `codeta_queue_rank_fk` (`rank_id`),
  KEY `codeta_queue_registrar_fk` (`registered_by`),
  CONSTRAINT `codeta_queue_branch_fk` FOREIGN KEY (`branch_id`) REFERENCES `codeta_branches` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_queue_rank_fk` FOREIGN KEY (`rank_id`) REFERENCES `codeta_ranks` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_queue_registrar_fk` FOREIGN KEY (`registered_by`) REFERENCES `codeta_profiles` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_queue_route_fk` FOREIGN KEY (`route_id`) REFERENCES `codeta_routes` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_queue_vehicle_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `codeta_vehicles` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `codeta_dispatch_queue`
--

LOCK TABLES `codeta_dispatch_queue` WRITE;
/*!40000 ALTER TABLE `codeta_dispatch_queue` DISABLE KEYS */;
/*!40000 ALTER TABLE `codeta_dispatch_queue` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-01  9:09:10
