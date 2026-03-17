# 家庭收纳 App (home-storage-app)
一款轻量的家庭收纳管理工具，解决「物品找不到、收纳混乱、保质期忘记」的问题。

## 核心功能
- 📦 物品管理：手动/扫码录入物品（名称、分类、位置、照片）
- 📍 收纳规划：按空间（厨房/衣柜/客厅）分类管理
- ⏰ 提醒功能：保质期、闲置物品处理提醒
- 💾 本地存储：无需网络，数据保存在本地
- ☁️ 云同步：多设备数据同步（待开发）

## 技术栈（新手友好）
- 前端：Flutter（Dart）- 跨平台适配 iOS/Android
- 存储：SQLite（本地）/ Firebase（云同步）
- 插件：扫码（flutter_barcode_scanner）、图片选择（image_picker）

## 快速开始
### 环境准备
1. 安装 Flutter 3.0+：https://flutter.dev/docs/get-started/install
2. 克隆仓库：
   ```bash
   git clone https://github.com/你的GitHub用户名/home-storage-app.git
   cd home-storage-app
