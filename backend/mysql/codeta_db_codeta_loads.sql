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
-- Table structure for table `codeta_loads`
--

DROP TABLE IF EXISTS `codeta_loads`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `codeta_loads` (
  `id` char(36) NOT NULL,
  `vehicle_id` char(36) DEFAULT NULL,
  `number_plate` varchar(24) NOT NULL,
  `branch_id` char(36) NOT NULL,
  `rank_id` char(36) NOT NULL,
  `route_id` char(36) NOT NULL,
  `direction` enum('outbound','inbound') NOT NULL DEFAULT 'outbound',
  `seats_loaded` smallint unsigned NOT NULL,
  `overload` tinyint(1) NOT NULL DEFAULT '0',
  `comment` text,
  `latitude` double DEFAULT NULL,
  `longitude` double DEFAULT NULL,
  `marshal_id` char(36) NOT NULL,
  `recorded_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `driver_shift_id` char(36) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `codeta_loads_day_plate` (`number_plate`,`recorded_at`),
  KEY `codeta_loads_branch_date` (`branch_id`,`recorded_at`),
  KEY `codeta_loads_route_date` (`route_id`,`recorded_at`),
  KEY `codeta_loads_rank_date` (`rank_id`,`recorded_at`),
  KEY `codeta_loads_vehicle_fk` (`vehicle_id`),
  KEY `codeta_loads_marshal_fk` (`marshal_id`),
  KEY `codeta_loads_driver_shift` (`driver_shift_id`),
  CONSTRAINT `codeta_loads_branch_fk` FOREIGN KEY (`branch_id`) REFERENCES `codeta_branches` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_loads_driver_shift_fk` FOREIGN KEY (`driver_shift_id`) REFERENCES `codeta_driver_shifts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `codeta_loads_marshal_fk` FOREIGN KEY (`marshal_id`) REFERENCES `codeta_profiles` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_loads_rank_fk` FOREIGN KEY (`rank_id`) REFERENCES `codeta_ranks` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_loads_route_fk` FOREIGN KEY (`route_id`) REFERENCES `codeta_routes` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `codeta_loads_vehicle_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `codeta_vehicles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `codeta_loads`
--

LOCK TABLES `codeta_loads` WRITE;
/*!40000 ALTER TABLE `codeta_loads` DISABLE KEYS */;
/*!40000 ALTER TABLE `codeta_loads` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-01  9:09:12
