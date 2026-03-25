import { useState } from 'react';
import { Button, Table, Space, Popconfirm, Tag, Typography, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { Container, ContainerType } from '../types';
import { useContainers } from '../store/ContainerContext';
import ContainerForm from '../components/ContainerForm';

const { Title } = Typography;

const typeLabels: Record<ContainerType, string> = {
  'shipping-container': '海运柜',
  'box': '包装箱',
  'pallet': '托盘',
};

const typeColors: Record<ContainerType, string> = {
  'shipping-container': 'blue',
  'box': 'green',
  'pallet': 'orange',
};

export default function ContainersPage() {
  const { containers, deleteContainer } = useContainers();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Container | undefined>();

  const columns: ColumnsType<Container> = [
    { title: '容器名称', dataIndex: 'name', key: 'name', width: 200 },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (t: ContainerType) => <Tag color={typeColors[t]}>{typeLabels[t]}</Tag>,
      filters: [
        { text: '海运柜', value: 'shipping-container' },
        { text: '包装箱', value: 'box' },
        { text: '托盘', value: 'pallet' },
      ],
      onFilter: (value, record) => record.type === value,
    },
    {
      title: '内部尺寸 (mm)',
      key: 'dimensions',
      width: 240,
      render: (_, r) => `${r.innerLength} × ${r.innerWidth} × ${r.innerHeight}`,
    },
    {
      title: '体积 (m³)',
      key: 'volume',
      width: 120,
      render: (_, r) => ((r.innerLength * r.innerWidth * r.innerHeight) / 1e9).toFixed(2),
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
          <Popconfirm title="确定删除此容器？" onConfirm={() => deleteContainer(record.id)}>
            <Button type="link" size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>容器管理</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(undefined); setFormOpen(true); }}>
          新增容器
        </Button>
      </div>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={containers}
        pagination={{ pageSize: 20 }}
        locale={{ emptyText: '暂无容器数据，请点击"新增容器"添加' }}
      />
      <ContainerForm
        open={formOpen}
        container={editing}
        onClose={() => { setFormOpen(false); setEditing(undefined); }}
      />
    </div>
  );
}
