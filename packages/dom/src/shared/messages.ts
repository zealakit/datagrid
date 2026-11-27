export type DataGridMessages = {
  readonly noRows: string;
  readonly noColumns: string;
  readonly selectRow: string;
  readonly selectAllRows: string;
  readonly expandRow: string;
  readonly collapseRow: string;
  readonly expandGroup: string;
  readonly collapseGroup: string;
  readonly dragToReorder: string;
  readonly previousPage: string;
  readonly nextPage: string;
  readonly pageStatus: (pageNumber: number, pageCount: number) => string;
  readonly filterRows: string;
  readonly filterColumn: (columnLabel: string) => string;
  readonly selectEntireGrid: string;
  readonly resizeColumn: (columnLabel: string) => string;
  readonly resizeRow: (rowLabel: string) => string;
  readonly editCell: (columnLabel: string) => string;
  readonly yes: string;
  readonly no: string;
  readonly cellActions: string;
  readonly copy: string;
  readonly paste: string;
  readonly cut: string;
  readonly clearContents: string;
  readonly selectAll: string;
  readonly exportCsv: string;
  readonly enterText: string;
  readonly enterNumber: string;
  readonly enterDate: string;
  readonly selectOption: string;
  readonly selectBoolean: string;
  readonly invalidValue: string;
  readonly unknownColumn: (columnId: string) => string;
};

export const dataGridMessagesEn: DataGridMessages = {
  noRows: "No rows",
  noColumns: "No columns",
  selectRow: "Select row",
  selectAllRows: "Select all rows",
  expandRow: "Expand row",
  collapseRow: "Collapse row",
  expandGroup: "Expand group",
  collapseGroup: "Collapse group",
  dragToReorder: "Drag to reorder row",
  previousPage: "Previous page",
  nextPage: "Next page",
  pageStatus: (pageNumber, pageCount) => `Page ${String(pageNumber)} of ${String(pageCount)}`,
  filterRows: "Filter rows",
  filterColumn: (columnLabel) => `Filter ${columnLabel}`,
  selectEntireGrid: "Select entire grid",
  resizeColumn: (columnLabel) => `Resize column ${columnLabel}`,
  resizeRow: (rowLabel) => `Resize row ${rowLabel}`,
  editCell: (columnLabel) => `Edit ${columnLabel}`,
  yes: "Yes",
  no: "No",
  cellActions: "Cell actions",
  copy: "Copy",
  paste: "Paste",
  cut: "Cut",
  clearContents: "Clear contents",
  selectAll: "Select all",
  exportCsv: "Export CSV",
  enterText: "Enter text.",
  enterNumber: "Enter a number.",
  enterDate: "Enter a valid date.",
  selectOption: "Choose one of the listed options.",
  selectBoolean: "Choose yes or no.",
  invalidValue: "Invalid value.",
  unknownColumn: (columnId) => `Unknown column: ${columnId}`,
};

export const dataGridMessagesVi: DataGridMessages = {
  noRows: "Không có dữ liệu",
  noColumns: "Không có cột",
  selectRow: "Chọn hàng",
  selectAllRows: "Chọn tất cả hàng",
  expandRow: "Mở rộng hàng",
  collapseRow: "Thu gọn hàng",
  expandGroup: "Mở rộng nhóm",
  collapseGroup: "Thu gọn nhóm",
  dragToReorder: "Kéo để sắp xếp lại hàng",
  previousPage: "Trang trước",
  nextPage: "Trang sau",
  pageStatus: (pageNumber, pageCount) => `Trang ${String(pageNumber)} / ${String(pageCount)}`,
  filterRows: "Lọc dữ liệu",
  filterColumn: (columnLabel) => `Lọc ${columnLabel}`,
  selectEntireGrid: "Chọn toàn bộ bảng",
  resizeColumn: (columnLabel) => `Thay đổi độ rộng cột ${columnLabel}`,
  resizeRow: (rowLabel) => `Thay đổi chiều cao hàng ${rowLabel}`,
  editCell: (columnLabel) => `Chỉnh sửa ${columnLabel}`,
  yes: "Có",
  no: "Không",
  cellActions: "Thao tác ô",
  copy: "Sao chép",
  paste: "Dán",
  cut: "Cắt",
  clearContents: "Xóa nội dung",
  selectAll: "Chọn tất cả",
  exportCsv: "Xuất CSV",
  enterText: "Nhập văn bản.",
  enterNumber: "Nhập một số.",
  enterDate: "Nhập ngày hợp lệ.",
  selectOption: "Chọn một trong các tùy chọn.",
  selectBoolean: "Chọn Có hoặc Không.",
  invalidValue: "Giá trị không hợp lệ.",
  unknownColumn: (columnId) => `Cột không tồn tại: ${columnId}`,
};

export const dataGridMessagesZhCN: DataGridMessages = {
  noRows: "暂无数据",
  noColumns: "暂无列",
  selectRow: "选择行",
  selectAllRows: "全选行",
  expandRow: "展开行",
  collapseRow: "收起行",
  expandGroup: "展开分组",
  collapseGroup: "收起分组",
  dragToReorder: "拖动以重新排序",
  previousPage: "上一页",
  nextPage: "下一页",
  pageStatus: (pageNumber, pageCount) => `第 ${String(pageNumber)} / ${String(pageCount)} 页`,
  filterRows: "筛选行",
  filterColumn: (columnLabel) => `筛选 ${columnLabel}`,
  selectEntireGrid: "全选表格",
  resizeColumn: (columnLabel) => `调整列宽 ${columnLabel}`,
  resizeRow: (rowLabel) => `调整行高 ${rowLabel}`,
  editCell: (columnLabel) => `编辑 ${columnLabel}`,
  yes: "是",
  no: "否",
  cellActions: "单元格操作",
  copy: "复制",
  paste: "粘贴",
  cut: "剪切",
  clearContents: "清除内容",
  selectAll: "全选",
  exportCsv: "导出 CSV",
  enterText: "请输入文本。",
  enterNumber: "请输入数字。",
  enterDate: "请输入有效日期。",
  selectOption: "请从列表中选择一项。",
  selectBoolean: "请选择是或否。",
  invalidValue: "无效值。",
  unknownColumn: (columnId) => `未知列：${columnId}`,
};

export function resolveDataGridMessages(overrides?: Partial<DataGridMessages>): DataGridMessages {
  if (!overrides) {
    return dataGridMessagesEn;
  }

  return { ...dataGridMessagesEn, ...overrides };
}
