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
-- Table structure for table `codeta_auth_sessions`
--

DROP TABLE IF EXISTS `codeta_auth_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `codeta_auth_sessions` (
  `token_hash` char(64) NOT NULL,
  `user_id` char(36) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` timestamp NOT NULL,
  PRIMARY KEY (`token_hash`),
  KEY `codeta_auth_sessions_user_expiry` (`user_id`,`expires_at`),
  CONSTRAINT `codeta_auth_sessions_profile_fk` FOREIGN KEY (`user_id`) REFERENCES `codeta_profiles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `codeta_auth_sessions`
--

LOCK TABLES `codeta_auth_sessions` WRITE;
/*!40000 ALTER TABLE `codeta_auth_sessions` DISABLE KEYS */;
INSERT INTO `codeta_auth_sessions` VALUES ('1857c00d73f4dab314412a1eb94e0fbcef6db4c373c705e7d3b456ddae46b158','1a1856b5-8a17-4856-956e-c0381b3faa3d','2026-11-25 08:15:37','2026-12-02 08:15:38'),('3ee2ea2140cb2b40c0e4aeb9f90bb4ee4cd425c3074560ce1d1caa63dbe99323','aff10a3c-8a7a-4e46-aa25-fed0a96b3eb5','2026-11-25 08:22:33','2026-12-02 08:22:34'),('7c2b0c7433569b01c134260fbb8ccb5a94fb834015e0e8003ca13e03981bc7ab','bf0403a5-da26-43c5-8231-1fa4996f3034','2026-11-25 08:24:01','2026-12-02 08:24:01');
/*!40000 ALTER TABLE `codeta_auth_sessions` ENABLE KEYS */;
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
