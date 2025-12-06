#!/usr/bin/env node

/**
 * HEIC 转 JPG 脚本
 * 将指定文件夹中的 HEIC 图片转换为 JPG 格式，同时保留原始元数据
 *
 * 用法: node convert_heic_to_jpg.mjs <源文件夹> [目标文件夹]
 * 如果不指定目标文件夹，则在源文件夹中生成 JPG 文件
 */

import { readdir, readFile, writeFile, stat, utimes } from "node:fs/promises";
import { join, extname, basename } from "node:path";
import { Buffer } from "node:buffer";
import convert from "heic-convert";
import { exiftool } from "exiftool-vendored";

// 获取命令行参数
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log("用法: node convert_heic_to_jpg.mjs <源文件夹> [目标文件夹]");
  console.log("示例: node convert_heic_to_jpg.mjs ./photos ./output");
  process.exit(1);
}

const sourceDir = args[0];
const targetDir = args[1] || sourceDir;

/**
 * 检查文件是否为 HEIC 格式
 */
function isHeicFile(filename) {
  const ext = extname(filename).toLowerCase();
  return ext === ".heic" || ext === ".heif";
}

/**
 * 复制文件的时间戳（创建时间、修改时间）
 */
async function copyFileTimestamps(sourcePath, targetPath) {
  const stats = await stat(sourcePath);
  await utimes(targetPath, stats.atime, stats.mtime);
}

/**
 * 复制 EXIF 元数据
 */
async function copyExifMetadata(sourcePath, targetPath) {
  try {
    // 读取源文件的 EXIF 数据
    const sourceTags = await exiftool.read(sourcePath);

    // 准备要写入的标签（排除一些只读和系统标签）
    const tagsToWrite = {};

    // 复制重要的日期时间标签
    if (sourceTags.DateTimeOriginal)
      tagsToWrite.DateTimeOriginal = sourceTags.DateTimeOriginal;
    if (sourceTags.CreateDate) tagsToWrite.CreateDate = sourceTags.CreateDate;
    if (sourceTags.ModifyDate) tagsToWrite.ModifyDate = sourceTags.ModifyDate;

    // 复制 GPS 信息
    if (sourceTags.GPSLatitude)
      tagsToWrite.GPSLatitude = sourceTags.GPSLatitude;
    if (sourceTags.GPSLongitude)
      tagsToWrite.GPSLongitude = sourceTags.GPSLongitude;
    if (sourceTags.GPSAltitude)
      tagsToWrite.GPSAltitude = sourceTags.GPSAltitude;

    // 复制相机信息
    if (sourceTags.Make) tagsToWrite.Make = sourceTags.Make;
    if (sourceTags.Model) tagsToWrite.Model = sourceTags.Model;
    if (sourceTags.LensModel) tagsToWrite.LensModel = sourceTags.LensModel;

    // 复制拍摄参数
    if (sourceTags.ExposureTime)
      tagsToWrite.ExposureTime = sourceTags.ExposureTime;
    if (sourceTags.FNumber) tagsToWrite.FNumber = sourceTags.FNumber;
    if (sourceTags.ISO) tagsToWrite.ISO = sourceTags.ISO;
    if (sourceTags.FocalLength)
      tagsToWrite.FocalLength = sourceTags.FocalLength;

    // 复制图片方向
    if (sourceTags.Orientation)
      tagsToWrite.Orientation = sourceTags.Orientation;

    // 写入标签到目标文件
    if (Object.keys(tagsToWrite).length > 0) {
      await exiftool.write(targetPath, tagsToWrite, {
        writeArgs: ["-overwrite_original"],
      });
    }
  } catch (error) {
    console.warn(`  ⚠️  无法复制 EXIF 元数据: ${error.message}`);
  }
}

/**
 * 转换单个 HEIC 文件为 JPG
 */
async function convertHeicToJpg(sourcePath, targetPath) {
  // 读取 HEIC 文件
  const inputBuffer = await readFile(sourcePath);

  // 转换为 JPG
  const outputBuffer = await convert({
    buffer: inputBuffer,
    format: "JPEG",
    quality: 0.95, // 高质量输出
  });

  // 写入 JPG 文件
  await writeFile(targetPath, Buffer.from(outputBuffer));

  // 复制 EXIF 元数据
  await copyExifMetadata(sourcePath, targetPath);

  // 复制文件时间戳
  await copyFileTimestamps(sourcePath, targetPath);
}

/**
 * 主函数
 */
async function main() {
  console.log(`📁 源文件夹: ${sourceDir}`);
  console.log(`📁 目标文件夹: ${targetDir}`);
  console.log("");

  try {
    // 读取源文件夹中的所有文件
    const files = await readdir(sourceDir);

    // 过滤出 HEIC 文件
    const heicFiles = files.filter(isHeicFile);

    if (heicFiles.length === 0) {
      console.log("❌ 未找到 HEIC 文件");
      await exiftool.end();
      return;
    }

    console.log(`🔍 找到 ${heicFiles.length} 个 HEIC 文件\n`);

    let successCount = 0;
    let failCount = 0;

    for (const file of heicFiles) {
      const sourcePath = join(sourceDir, file);
      const jpgFilename = basename(file, extname(file)) + ".jpg";
      const targetPath = join(targetDir, jpgFilename);

      console.log(`🔄 正在转换: ${file}`);

      try {
        await convertHeicToJpg(sourcePath, targetPath);
        console.log(`   ✅ 已保存: ${jpgFilename}`);
        successCount++;
      } catch (error) {
        console.error(`   ❌ 转换失败: ${error.message}`);
        failCount++;
      }
    }

    console.log("\n========================================");
    console.log(`✅ 成功: ${successCount} 个文件`);
    if (failCount > 0) {
      console.log(`❌ 失败: ${failCount} 个文件`);
    }
    console.log("========================================");
  } catch (error) {
    console.error(`❌ 错误: ${error.message}`);
  } finally {
    // 关闭 exiftool 进程
    await exiftool.end();
  }
}

// 运行主函数
main();

