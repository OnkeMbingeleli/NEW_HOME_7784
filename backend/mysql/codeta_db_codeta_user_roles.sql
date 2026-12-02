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
-- Table structure for table `codeta_user_roles`
--

DROP TABLE IF EXISTS `codeta_user_roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `codeta_user_roles` (
  `user_id` char(36) NOT NULL,
  `role` enum('master_key','super_admin','management','marshal','patroller','route_office','scanner') NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`,`role`),
  KEY `codeta_user_roles_role` (`role`),
  CONSTRAINT `codeta_user_roles_profile_fk` FOREIGN KEY (`user_id`) REFERENCES `codeta_profiles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `codeta_user_roles`
--

LOCK TABLES `codeta_user_roles` WRITE;
/*!40000 ALTER TABLE `codeta_user_roles` DISABLE KEYS */;
INSERT INTO `codeta_user_roles` VALUES ('18223ae4-0739-4e0d-9668-82d10c9e6de4','route_office','2026-11-30 13:55:22'),('1a1856b5-8a17-4856-956e-c0381b3faa3d','marshal','2026-11-25 07:47:53'),('823986e4-36fe-4c13-8a7f-494874985c95','marshal','2026-11-30 13:55:19'),('84237fea-0e55-40ed-986d-dda292445f9e','super_admin','2026-11-30 13:55:17'),('aff10a3c-8a7a-4e46-aa25-fed0a96b3eb5','patroller','2026-11-25 07:47:53'),('be41c5b3-7610-4026-93c0-325dcde7ded1','patroller','2026-11-30 13:55:21'),('bf0403a5-da26-43c5-8231-1fa4996f3034','management','2026-11-25 07:47:54'),('d464daab-7b5d-49f8-ac7b-027e048485e8','scanner','2026-11-30 13:55:25');
/*!40000 ALTER TABLE `codeta_user_roles` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-01  9:09:15
