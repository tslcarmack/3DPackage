import { useState, useEffect } from 'react';
import { Table, Button, Space, Typography, Popconfirm, message, Modal, Input, Tag, Empty, Upload } from 'antd';
import { EyeOutlined, DeleteOutlined, ShareAltOutlined, UploadOutlined, ArrowLeftOutlined, DownloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { PackingPlan } from '../types';
import { loadPlans, deletePlan, savePlan, generateShareURL, isShareURLTooLong } from '../utils/planShare';
import { downloadJSON } from '../utils/storage';
import PlanViewer from '../components/PlanViewer';

const { Title } = Typography;

export default function PlansPage() {
  const [plans, setPlans] = useState<PackingPlan[]>([]);
  const [viewing, setViewing] = useState<PackingPlan | null>(null);
  useEffect(() => {
    setPlans(loadPlans());
  }, []);

  const handleDelete = (id: string) => {
    deletePlan(id);
    setPlans(loadPlans());
    message.success('已删除');
  };

  const handleShare = (plan: PackingPlan) => {
    if (isShareURLTooLong(plan)) {
      Modal.info({
        title: '数据量较大，无法通过链接分享',
        content: '请下载 JSON 文件后发送给对方。',
        okText: '下载 JSON',
        onOk: () => downloadJSON(plan, `${plan.name}.json`),
      });
      return;
    }
    const url = generateShareURL(plan);
    navigator.clipboard.writeText(url).then(() => {
      message.success('分享链接已复制到剪贴板');
    }).catch(() => {
      Modal.info({
        title: '分享链接',
        content: (
          <Input.TextArea value={url} readOnly autoSize={{ minRows: 3, maxRows: 6 }}
            onClick={(e) => (e.target as HTMLTextAreaElement).select()} />
        ),
      });
    });
  };

  const handleImportJSON = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const plan = JSON.parse(e.target?.result as string) as PackingPlan;
        if (!plan.id || !plan.results || !plan.container) {
          message.error('无效的方案文件');
          return;
        }
        plan.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        savePlan(plan);
        setPlans(loadPlans());
        message.success('方案已导入');
      } catch {
        message.error('文件解析失败');
      }
    };
    reader.readAsText(file);
    return false;
  };

  if (viewing) {
    return (
      <div>
        <PlanViewer
          plan={viewing}
          header={
            <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Title level={4} style={{ margin: 0 }}>{viewing.name}</Title>
              <Space>
                <Button icon={<ShareAltOutlined />} onClick={() => handleShare(viewing)}>分享链接</Button>
                <Button icon={<DownloadOutlined />} onClick={() => downloadJSON(viewing, `${viewing.name}.json`)}>导出 JSON</Button>
                <Button icon={<ArrowLeftOutlined />} onClick={() => setViewing(null)}>返回列表</Button>
              </Space>
            </div>
          }
        />
      </div>
    );
  }

  const columns: ColumnsType<PackingPlan> = [
    { title: '方案名称', dataIndex: 'name', key: 'name', ellipsis: true },
    {
      title: '容器',
      key: 'container',
      width: 160,
      render: (_, r) => r.container.name,
    },
    {
      title: '容器数',
      key: 'containers',
      width: 80,
      align: 'center',
      render: (_, r) => r.totalContainers,
    },
    {
      title: '产品',
      key: 'items',
      width: 100,
      render: (_, r) => `${r.totalPlaced}/${r.totalItems}`,
    },
    {
      title: '利用率',
      key: 'util',
      width: 90,
      render: (_, r) => (
        <Tag color={r.overallUtilization > 70 ? 'green' : r.overallUtilization > 40 ? 'orange' : 'red'}>
          {r.overallUtilization.toFixed(1)}%
        </Tag>
      ),
    },
    {
      title: '创建时间',
      key: 'time',
      width: 170,
      render: (_, r) => new Date(r.createdAt).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (_, r) => (
        <Space>
          <Button size="small" type="link" icon={<EyeOutlined />} onClick={() => setViewing(r)}>查看</Button>
          <Button size="small" type="link" icon={<ShareAltOutlined />} onClick={() => handleShare(r)}>分享</Button>
          <Popconfirm title="确定删除此方案？" onConfirm={() => handleDelete(r.id)} okText="确定" cancelText="取消">
            <Button size="small" type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>历史方案</Title>
        <Upload accept=".json" showUploadList={false} beforeUpload={handleImportJSON}>
          <Button icon={<UploadOutlined />}>导入方案</Button>
        </Upload>
      </div>
      {plans.length === 0 ? (
        <Empty description="暂无保存的方案" />
      ) : (
        <Table
          rowKey="id"
          columns={columns}
          dataSource={plans}
          size="small"
          pagination={{ pageSize: 10 }}
        />
      )}
    </div>
  );
}
