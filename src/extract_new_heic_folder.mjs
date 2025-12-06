#!/usr/bin/env node

/**
 * 提取 HEIC/HEIF 图片脚本
 * 将指定文件夹中的 HEIC/HEIF 图片移动到该目录下的 heic_heif 文件夹
 *
 * 用法: node extract_new_heic_folder.mjs <目标文件夹>
 */

import { readdir, rename, mkdir, access } from "node:fs/promises";
import { join, extname } from "node:path";

// 获取命令行参数
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log("用法: node extract_new_heic_folder.mjs <目标文件夹>");
  console.log("示例: node extract_new_heic_folder.mjs ./photos");
  process.exit(1);
}

const sourceDir = args[0];
const targetDir = join(sourceDir, "heic_heif");

/**
 * 检查文件是否为 HEIC/HEIF 格式
 */
function isHeicFile(filename) {
  const ext = extname(filename).toLowerCase();
  return ext === ".heic" || ext === ".heif";
}

/**
 * 确保目标目录存在
 */
async function ensureTargetDir() {
  try {
    await access(targetDir);
  } catch {
    await mkdir(targetDir, { recursive: true });
    console.log(`📁 已创建目录: ${targetDir}`);
  }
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

    // 过滤出 HEIC/HEIF 文件
    const heicFiles = files.filter(isHeicFile);

    if (heicFiles.length === 0) {
      console.log("❌ 未找到 HEIC/HEIF 文件");
      return;
    }

    console.log(`🔍 找到 ${heicFiles.length} 个 HEIC/HEIF 文件\n`);

    // 确保目标目录存在
    await ensureTargetDir();

    let successCount = 0;
    let failCount = 0;

    for (const file of heicFiles) {
      const sourcePath = join(sourceDir, file);
      const targetPath = join(targetDir, file);

      try {
        await rename(sourcePath, targetPath);
        console.log(`✅ 已移动: ${file}`);
        successCount++;
      } catch (error) {
        console.error(`❌ 移动失败: ${file} - ${error.message}`);
        failCount++;
      }
    }

    console.log("\n========================================");
    console.log(`✅ 成功移动: ${successCount} 个文件`);
    if (failCount > 0) {
      console.log(`❌ 移动失败: ${failCount} 个文件`);
    }
    console.log(`📁 目标位置: ${targetDir}`);
    console.log("========================================");
  } catch (error) {
    console.error(`❌ 错误: ${error.message}`);
    process.exit(1);
  }
}

// 运行主函数
main();
