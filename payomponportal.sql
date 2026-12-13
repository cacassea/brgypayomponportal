-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: sql102.infinityfree.com
-- Generation Time: Dec 13, 2026 at 10:56 AM
-- Server version: 11.8.10-MariaDB
-- PHP Version: 8.4.28

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `if0_43681444_payomponportal`
--

-- --------------------------------------------------------

--
-- Table structure for table `announcements`
--

CREATE TABLE `announcements` (
  `id` int(11) NOT NULL,
  `title` varchar(200) NOT NULL,
  `category` varchar(100) NOT NULL,
  `message` text NOT NULL,
  `author_id` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `announcements`
--

INSERT INTO `announcements` (`id`, `title`, `category`, `message`, `author_id`, `created_at`) VALUES
(2, 'Portal Testing Announcement', 'General Announcement', 'This is a test announcement for the Barangay Payompon E-Services Portal.', 2, '2026-12-12 15:15:19'),
(3, 'Barangay Portal System Update', 'General Announcement', 'The Barangay Payompon E-Services Portal is now available for residents to access barangay information, community announcements, and online document request services.', 2, '2026-12-12 16:06:17');

-- --------------------------------------------------------

--
-- Table structure for table `document_requests`
--

CREATE TABLE `document_requests` (
  `id` int(11) NOT NULL,
  `request_code` varchar(30) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `document_type` varchar(100) NOT NULL,
  `purpose` varchar(150) NOT NULL,
  `notes` text DEFAULT NULL,
  `status` enum('Pending','Approved','Completed','Rejected') NOT NULL DEFAULT 'Pending',
  `submitted_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `document_requests`
--

INSERT INTO `document_requests` (`id`, `request_code`, `user_id`, `document_type`, `purpose`, `notes`, `status`, `submitted_at`, `updated_at`) VALUES
(1, 'REQ-E509595052', 1, 'Barangay Clearance', 'Employment', 'Test request for database connection.', 'Completed', '2026-12-12 15:43:14', '2026-12-12 16:37:26');

-- --------------------------------------------------------

--
-- Table structure for table `portal_pages`
--

CREATE TABLE `portal_pages` (
  `id` int(11) NOT NULL,
  `page_key` varchar(100) NOT NULL,
  `title` varchar(200) NOT NULL,
  `content` longtext DEFAULT NULL,
  `updated_by` int(11) DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `portal_pages`
--

INSERT INTO `portal_pages` (`id`, `page_key`, `title`, `content`, `updated_by`, `updated_at`) VALUES
(1, 'about', 'About Barangay Payompon', '{\"description\":\"Official Information and Services of Barangay PayomponOfficial Information and Services of Barangay Payompon\",\"body\":\"Lorem ipsum is standard placeholder or dummy text used in design, publishing, and web development to preview layouts without distracting readers with real words.\"}', 2, '2026-12-12 16:31:49');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `full_name` varchar(150) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('resident','admin','staff') NOT NULL DEFAULT 'resident',
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `full_name`, `email`, `password_hash`, `role`, `created_at`) VALUES
(1, 'Patrick Mariano', 'patronjohnpatrick76@gmail.com', '$2y$12$UyrHfruPuJFrrow2msh6/.1FDT0/iuXPQWXZBtD2JWUoHg6kD9tzK', 'resident', '2026-12-12 14:11:23'),
(2, 'Administrator', 'admin@payompon.gov.ph', '$2y$12$3yRwN1/O62MNkLPzvqJqLumOEQr2cZ7gNIzSim/SDw5aTaPno0.v6', 'admin', '2026-12-12 15:05:44'),
(3, 'Rose Ann Inmenzo', 'rara@gmail.com', '$2y$12$rbCpuU2nPPM3K2IxCdAK1eH98Q67TC0V0fdF4N16IleRY1SbOsY5e', 'resident', '2026-12-13 15:54:14');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `announcements`
--
ALTER TABLE `announcements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_announcements_author` (`author_id`);

--
-- Indexes for table `document_requests`
--
ALTER TABLE `document_requests`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `request_code` (`request_code`),
  ADD KEY `fk_requests_user` (`user_id`);

--
-- Indexes for table `portal_pages`
--
ALTER TABLE `portal_pages`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `page_key` (`page_key`),
  ADD KEY `fk_portal_pages_editor` (`updated_by`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `announcements`
--
ALTER TABLE `announcements`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `document_requests`
--
ALTER TABLE `document_requests`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `portal_pages`
--
ALTER TABLE `portal_pages`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `announcements`
--
ALTER TABLE `announcements`
  ADD CONSTRAINT `fk_announcements_author` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `document_requests`
--
ALTER TABLE `document_requests`
  ADD CONSTRAINT `fk_requests_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `portal_pages`
--
ALTER TABLE `portal_pages`
  ADD CONSTRAINT `fk_portal_pages_editor` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
