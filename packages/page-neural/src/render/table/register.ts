// 动态导入所有register.ts文件
const registerFiles = import.meta.glob('./cells/**/register.ts');

for (const file of Object.values(registerFiles)) {
  file();
}
