import { useState, useRef } from 'react';
import { Button, Table, Space, Popconfirm, Tag, Typography, message, Upload } from 'antd';
import { PlusOutlined, UploadOutlined, DownloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { Product, RotationRule } from '../types';
import { useProducts } from '../store/ProductContext';
import { downloadJSON, readJSONFile } from '../utils/storage';
import ProductForm from '../components/ProductForm';

const { Title } = Typography;

const rotationLabels: Record<RotationRule, string> = {
  'all': '全方向旋转',
  'horizontal-only': '仅水平旋转',
  'no-rotation': '不允许旋转',
};

const rotationColors: Record<RotationRule, string> = {
  'all': 'green',
  'horizontal-only': 'blue',
  'no-rotation': 'red',
};

export default function ProductsPage() {
  const { products, deleteProduct, importProducts } = useProducts();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | undefined>();
  const uploadRef = useRef<HTMLInputElement>(null);

  const columns: ColumnsType<Product> = [
    { title: '产品编码', dataIndex: 'code', key: 'code', width: 140 },
    { title: '产品名称', dataIndex: 'name', key: 'name', width: 160 },
    {
      title: '尺寸 (mm)',
      key: 'dimensions',
      width: 180,
      render: (_, r) => `${r.length} × ${r.width} × ${r.height}`,
    },
    {
      title: '颜色',
      dataIndex: 'color',
      key: 'color',
      width: 80,
      render: (c: string) => (
        <div style={{ width: 24, height: 24, background: c, borderRadius: 4, border: '1px solid #d9d9d9' }} />
      ),
    },
    {
      title: '翻转规则',
      dataIndex: 'allowRotation',
      key: 'allowRotation',
      width: 140,
      render: (r: RotationRule) => <Tag color={rotationColors[r]}>{rotationLabels[r]}</Tag>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" onClick={() => { setEditing(record); setFormOpen(true); }}>
            编辑
          </Button>
          <Popconfirm title="确定删除此产品？" onConfirm={() => deleteProduct(record.id)}>
            <Button type="link" size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const handleExport = () => {
    downloadJSON(products, 'products.json');
    message.success('产品数据已导出');
  };

  const handleImport = async (file: File) => {
    try {
      const data = await readJSONFile<Product[]>(file);
      if (!Array.isArray(data)) throw new Error('Invalid format');
      importProducts(data);
      message.success(`已导入 ${data.length} 个产品`);
    } catch {
      message.error('导入失败：文件格式不正确');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>产品管理</Title>
        <Space>
          <Upload
            accept=".json"
            showUploadList={false}
            beforeUpload={(file) => { handleImport(file); return false; }}
          >
            <Button icon={<UploadOutlined />}>导入</Button>
          </Upload>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>导出</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(undefined); setFormOpen(true); }}>
            新增产品
          </Button>
        </Space>
      </div>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={products}
        pagination={{ pageSize: 20 }}
        locale={{ emptyText: '暂无产品数据，请点击"新增产品"添加' }}
      />
      <ProductForm
        open={formOpen}
        product={editing}
        onClose={() => { setFormOpen(false); setEditing(undefined); }}
      />
    </div>
  );
}
