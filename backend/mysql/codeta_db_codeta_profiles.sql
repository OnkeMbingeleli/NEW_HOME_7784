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
-- Table structure for table `codeta_profiles`
--

DROP TABLE IF EXISTS `codeta_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `codeta_profiles` (
  `id` char(36) NOT NULL,
  `email` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `full_name` varchar(120) DEFAULT NULL,
  `surname` varchar(120) DEFAULT NULL,
  `title` varchar(24) DEFAULT NULL,
  `status` enum('active','suspended') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `codeta_profiles`
--

LOCK TABLES `codeta_profiles` WRITE;
/*!40000 ALTER TABLE `codeta_profiles` DISABLE KEYS */;
INSERT INTO `codeta_profiles` VALUES ('18223ae4-0739-4e0d-9668-82d10c9e6de4','demo.routeoffice@codeta.test','scrypt$0efbMMe28/vtgMwqxRCzgg==$p6fxX4DxQE2AR7J7xTnnn3/R5JtdaBT9y7Sq3othBXBFL3aNKThVNhhc/kbMgxGdE4Ikuv4Ia2MRoQvenr5kog==','Demo Route Office',NULL,NULL,'active','2026-11-30 13:55:22','2026-11-30 13:55:22'),('1a1856b5-8a17-4856-956e-c0381b3faa3d','marshal.demo@codeta.test','scrypt$2dOjS7QYElN4iNoBWtOg9g==$Np+Wb2nCDNCEDGVuUp7wQFXnMiJxz1UyOjtX+XQlj6fX5XhOMC5yP/AYfTyzm3j+pvVibBO9HpEOhd6Cb/wP2A==','Demo Marshal',NULL,NULL,'active','2026-11-25 07:47:53','2026-11-25 07:47:53'),('823986e4-36fe-4c13-8a7f-494874985c95','demo.marshal@codeta.test','scrypt$1yvlryZA1oR9+HFrY8mJlQ==$bvAQwgexjnH7rpud+yZF0IHjOFcSh1EeEAqnE3sVfvLxCWrt+Hg0BEFdpmLCfbee+SThXcqyz9RyZeCCK4igag==','Demo Marshal',NULL,NULL,'active','2026-11-30 13:55:19','2026-11-30 13:55:19'),('84237fea-0e55-40ed-986d-dda292445f9e','demo.admin@codeta.test','scrypt$utVoOn9r9HVyBpP26VvfuQ==$NnqzJVKz8MIq/nnMw4QB2BbovB1pajgSVlIRaYqYOed/FI6WlQpR4w1QuqAhDU2CbVDRwsYLdq76JCDrVqf2UQ==','Demo Head Office Admin',NULL,NULL,'active','2026-11-30 13:55:17','2026-11-30 13:55:17'),('aff10a3c-8a7a-4e46-aa25-fed0a96b3eb5','patroller.demo@codeta.test','scrypt$Gw6ahSF/NqL81C69R9+zjA==$H1tyzVrvHAUohbYzrJZO8Tu4rJEeZSC82CDvjvJ6EbMCYmv1AfZ9rc5x4fJzTa8fpoFvljMudvlnfRGnLQaWng==','Demo Patroller',NULL,NULL,'active','2026-11-25 07:47:53','2026-11-25 07:47:53'),('be41c5b3-7610-4026-93c0-325dcde7ded1','demo.patroller@codeta.test','scrypt$76JNcov5OLjU5yIVLxJRgA==$lu0xqDg0joXlMKdaW6pBjqw9mpsJWPcj7dO7Eccpno23IhjFTqrCSqmUpLLpTpW7aCEXRrgI6gGFxBzfQSL0cQ==','Demo Patroller',NULL,NULL,'active','2026-11-30 13:55:21','2026-11-30 13:55:21'),('bf0403a5-da26-43c5-8231-1fa4996f3034','headoffice.demo@codeta.test','scrypt$BbSAm3Nsd8b0D03UiYLsJg==$xxykSraEYzW8bAmJyYGDjLqt+hlwAOL35MvsYZuCgzg5mjSL2uHewL84Eu+0Ues3PNmlKztx8g7ah9LjBdMZ4w==','Demo Head Office',NULL,NULL,'active','2026-11-25 07:47:54','2026-11-25 07:47:54'),('d464daab-7b5d-49f8-ac7b-027e048485e8','demo.scanner@codeta.test','scrypt$eM6HAv6ptS5bDGWcq0jILw==$8Il+HXtuVoPTRdd+WH4/vizevAzF2qtVOKqAaRgof2AebloxkEkzwD8iIsE1c5/svOwNab0tcoMbCvdkkfJ48g==','Demo Scanner',NULL,NULL,'active','2026-11-30 13:55:25','2026-11-30 13:55:25');
/*!40000 ALTER TABLE `codeta_profiles` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-01  9:09:14
