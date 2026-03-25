import { useState } from 'react';
import { Button, Card, Select, InputNumber, Table, Space, Typography, message, Empty, Modal, Input } from 'antd';
import { PlusOutlined, DeleteOutlined, ExperimentOutlined, SaveOutlined, ShareAltOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { PackingItem, PackingPlan } from '../types';
import { useProducts } from '../store/ProductContext';
import { useContainers } from '../store/ContainerContext';
import { usePackingWorker } from '../utils/usePackingWorker';
import { savePlan, generateShareURL, isShareURLTooLong } from '../utils/planShare';
import { downloadJSON } from '../utils/storage';
import PlanViewer from '../components/PlanViewer';

const { Title, Text } = Typography;

export default function PackingPage() {
  const { products } = useProducts();
  const { containers } = useContainers();
  const { loading, plan, runPacking, clearPlan } = usePackingWorker();

  const [selectedContainerId, setSelectedContainerId] = useState<string | null>(null);
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
  const [addProductId, setAddProductId] = useState<string | null>(null);

  // Save modal
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');

  const selectedContainer = containers.find((c) => c.id === selectedContainerId);

  const handleAddProduct = () => {
    if (!addProductId) { message.warning('请先选择产品'); return; }
    const product = products.find((p) => p.id === addProductId);
    if (!product) return;
    if (packingItems.find((i) => i.product.id === addProductId)) {
      message.info('该产品已在列表中，请调整数量');
      return;
    }
    setPackingItems([...packingItems, { product, quantity: 1 }]);
    setAddProductId(null);
  };

  const handleQuantityChange = (productId: string, qty: number) => {
    setPackingItems(packingItems.map((i) =>
      i.product.id === productId ? { ...i, quantity: qty } : i
    ));
  };

  const handleRemoveItem = (productId: string) => {
    setPackingItems(packingItems.filter((i) => i.product.id !== productId));
  };

  const handleStartPacking = () => {
    if (!selectedContainer) { message.warning('请先选择容器'); return; }
    if (packingItems.length === 0) { message.warning('请至少添加一种产品'); return; }
    runPacking(selectedContainer, packingItems);
  };

  const handleSave = () => {
    if (!plan) return;
    setSaveName(plan.name);
    setSaveOpen(true);
  };

  const handleSaveConfirm = () => {
    if (!plan) return;
    const toSave: PackingPlan = { ...plan, name: saveName || plan.name };
    savePlan(toSave);
    message.success('方案已保存');
    setSaveOpen(false);
  };

  const handleShare = () => {
    if (!plan) return;
    if (isShareURLTooLong(plan)) {
      Modal.info({
        title: '数据量较大，无法通过链接分享',
        content: '请下载 JSON 文件后发送给对方，对方可在"历史方案"页面导入查看。',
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

  const handleBack = () => {
    clearPlan();
  };

  const itemColumns: ColumnsType<PackingItem> = [
    { title: '编码', dataIndex: ['product', 'code'], key: 'code', width: 100 },
    { title: '名称', dataIndex: ['product', 'name'], key: 'name', width: 120 },
    {
      title: '尺寸 (mm)',
      key: 'dims',
      width: 150,
      render: (_, r) => `${r.product.length}×${r.product.width}×${r.product.height}`,
    },
    {
      title: '数量',
      key: 'quantity',
      width: 100,
      render: (_, r) => (
        <InputNumber
          min={1}
          max={9999}
          value={r.quantity}
          size="small"
          onChange={(v) => v && handleQuantityChange(r.product.id, v)}
        />
      ),
    },
    {
      title: '',
      key: 'action',
      width: 50,
      render: (_, r) => (
        <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => handleRemoveItem(r.product.id)} />
      ),
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>装箱计算</Title>

      {!plan ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card title="选择容器" size="small">
            <Select
              style={{ width: '100%' }}
              placeholder="请选择容器"
              value={selectedContainerId}
              onChange={setSelectedContainerId}
              options={containers.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.innerLength}×${c.innerWidth}×${c.innerHeight})`,
              }))}
              showSearch
              optionFilterProp="label"
              allowClear
            />
            {selectedContainer && (
              <div style={{ marginTop: 12, padding: 12, background: '#f6f8fa', borderRadius: 6, fontSize: 13 }}>
                <div><strong>{selectedContainer.name}</strong></div>
                <div>内部尺寸: {selectedContainer.innerLength} × {selectedContainer.innerWidth} × {selectedContainer.innerHeight} mm</div>
                <div>体积: {((selectedContainer.innerLength * selectedContainer.innerWidth * selectedContainer.innerHeight) / 1e9).toFixed(2)} m³</div>
              </div>
            )}
            {containers.length === 0 && (
              <Empty description="暂无容器，请先到容器管理页面添加" style={{ marginTop: 16 }} />
            )}
          </Card>

          <Card title="选择产品" size="small">
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <Select
                style={{ flex: 1 }}
                placeholder="搜索并选择产品"
                value={addProductId}
                onChange={setAddProductId}
                options={products.map((p) => ({
                  value: p.id,
                  label: `${p.code} - ${p.name} (${p.length}×${p.width}×${p.height})`,
                }))}
                showSearch
                optionFilterProp="label"
                allowClear
              />
              <Button icon={<PlusOutlined />} onClick={handleAddProduct}>添加</Button>
            </div>
            {products.length === 0 && (
              <Empty description="暂无产品，请先到产品管理页面添加" />
            )}
            {packingItems.length > 0 && (
              <Table
                rowKey={(r) => r.product.id}
                columns={itemColumns}
                dataSource={packingItems}
                size="small"
                pagination={false}
              />
            )}
          </Card>

          <div style={{ gridColumn: '1 / -1', textAlign: 'center' }}>
            <Button
              type="primary"
              size="large"
              icon={<ExperimentOutlined />}
              loading={loading}
              onClick={handleStartPacking}
              style={{ minWidth: 200 }}
            >
              {loading ? '计算中...' : '开始装箱'}
            </Button>
          </div>
        </div>
      ) : (
        <PlanViewer
          plan={plan}
          header={
            <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text type="secondary">{plan.name}</Text>
              <Space>
                <Button icon={<SaveOutlined />} onClick={handleSave}>保存方案</Button>
                <Button icon={<ShareAltOutlined />} onClick={handleShare}>分享链接</Button>
                <Button onClick={handleBack}>返回重新计算</Button>
              </Space>
            </div>
          }
        />
      )}

      <Modal
        title="保存装箱方案"
        open={saveOpen}
        onOk={handleSaveConfirm}
        onCancel={() => setSaveOpen(false)}
        okText="保存"
        cancelText="取消"
      >
        <Input
          placeholder="请输入方案名称"
          value={saveName}
          onChange={(e) => setSaveName(e.target.value)}
          onPressEnter={handleSaveConfirm}
        />
      </Modal>
    </div>
  );
}
