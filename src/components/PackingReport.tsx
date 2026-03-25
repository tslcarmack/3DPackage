import { Button, Card, Statistic, Table, Tag, Space, Typography, Empty } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { PackingResult, Placement, UnplacedItem } from '../types';
import { downloadJSON, downloadCSV } from '../utils/storage';

const { Title, Text } = Typography;

interface Props {
  result: PackingResult;
  currentStep: number;
  highlightedIndex: number | null;
  onHighlight: (index: number | null) => void;
}

export default function PackingReport({ result, currentStep, highlightedIndex, onHighlight }: Props) {
  const placementColumns: ColumnsType<Placement> = [
    {
      title: '#',
      dataIndex: 'sequence',
      key: 'sequence',
      width: 50,
      render: (seq: number) => (
        <span style={{ fontWeight: seq <= currentStep ? 700 : 400, color: seq <= currentStep ? '#1677ff' : '#999' }}>
          {seq}
        </span>
      ),
    },
    { title: '编码', dataIndex: ['product', 'code'], key: 'code', width: 100 },
    { title: '名称', dataIndex: ['product', 'name'], key: 'name', width: 120 },
    {
      title: '位置 (x,y,z)',
      key: 'position',
      width: 140,
      render: (_, r) => `(${r.x}, ${r.y}, ${r.z})`,
    },
    {
      title: '放置尺寸',
      key: 'dims',
      width: 150,
      render: (_, r) => `${r.placedLength}×${r.placedWidth}×${r.placedHeight}`,
    },
    {
      title: '体积 (cm³)',
      key: 'volume',
      width: 100,
      render: (_, r) => ((r.placedLength * r.placedWidth * r.placedHeight) / 1000).toFixed(1),
    },
  ];

  const unplacedColumns: ColumnsType<UnplacedItem> = [
    { title: '编码', dataIndex: ['product', 'code'], key: 'code' },
    { title: '名称', dataIndex: ['product', 'name'], key: 'name' },
    { title: '数量', dataIndex: 'quantity', key: 'quantity' },
  ];

  const handleExportJSON = () => {
    downloadJSON(result, `packing-report-${Date.now()}.json`);
  };

  const handleExportCSV = () => {
    const header = '序号,产品编码,产品名称,X,Y,Z,放置长,放置宽,放置高,体积(mm³)';
    const rows = result.placements.map((p) =>
      [p.sequence, p.product.code, p.product.name, p.x, p.y, p.z,
       p.placedLength, p.placedWidth, p.placedHeight,
       p.placedLength * p.placedWidth * p.placedHeight].join(',')
    );
    downloadCSV([header, ...rows].join('\n'), `packing-detail-${Date.now()}.csv`);
  };

  const containerVol = result.container.innerLength * result.container.innerWidth * result.container.innerHeight;
  const usedVol = result.placements.reduce((s, p) => s + p.placedLength * p.placedWidth * p.placedHeight, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card size="small" title="装箱汇总">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
          <Statistic title="空间利用率" value={result.utilization.toFixed(1)} suffix="%" valueStyle={{ color: result.utilization > 70 ? '#3f8600' : result.utilization > 40 ? '#d48806' : '#cf1322' }} />
          <Statistic title="已装入" value={result.totalPlaced} suffix="件" />
          <Statistic title="未装入" value={result.totalUnplaced} suffix="件" valueStyle={{ color: result.totalUnplaced > 0 ? '#cf1322' : '#3f8600' }} />
        </div>
        <div style={{ marginTop: 12, fontSize: 13, color: '#666' }}>
          <div>容器：{result.container.name} ({result.container.innerLength}×{result.container.innerWidth}×{result.container.innerHeight} mm)</div>
          <div>已用体积：{(usedVol / 1e6).toFixed(2)} / {(containerVol / 1e6).toFixed(2)} dm³</div>
        </div>
      </Card>

      <Card
        size="small"
        title="装箱明细"
        extra={
          <Space>
            <Button size="small" icon={<DownloadOutlined />} onClick={handleExportJSON}>JSON</Button>
            <Button size="small" icon={<DownloadOutlined />} onClick={handleExportCSV}>CSV</Button>
          </Space>
        }
      >
        <Table
          rowKey="sequence"
          columns={placementColumns}
          dataSource={result.placements}
          size="small"
          pagination={false}
          scroll={{ y: 300 }}
          rowClassName={(_, index) => highlightedIndex === index ? 'ant-table-row-selected' : ''}
          onRow={(_, index) => ({
            onClick: () => onHighlight(highlightedIndex === index ? null : (index ?? null)),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      {result.unplacedItems.length > 0 ? (
        <Card size="small" title={<span style={{ color: '#cf1322' }}>未装入产品</span>}>
          <Table
            rowKey={(r) => r.product.id}
            columns={unplacedColumns}
            dataSource={result.unplacedItems}
            size="small"
            pagination={false}
          />
        </Card>
      ) : (
        <Card size="small">
          <Tag color="success" style={{ fontSize: 14, padding: '4px 12px' }}>所有产品已全部装入</Tag>
        </Card>
      )}
    </div>
  );
}
