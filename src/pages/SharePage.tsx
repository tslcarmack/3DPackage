import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Result, Typography, Button } from 'antd';
import { shareDataToPlan } from '../utils/planShare';
import PlanViewer from '../components/PlanViewer';

const { Title, Text } = Typography;

export default function SharePage() {
  const [searchParams] = useSearchParams();
  const data = searchParams.get('d');

  const plan = useMemo(() => {
    if (!data) return null;
    return shareDataToPlan(data);
  }, [data]);

  if (!data || !plan) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Result
          status="warning"
          title="无法加载装箱方案"
          subTitle="链接无效或已过期，请确认链接是否正确。"
          extra={
            <Button type="primary" onClick={() => window.location.hash = '#/'}>
              返回首页
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PlanViewer
        plan={plan}
        header={
          <div style={{ marginBottom: 12, padding: '12px 16px', background: '#f0f5ff', borderRadius: 8, border: '1px solid #d6e4ff' }}>
            <Title level={4} style={{ margin: 0 }}>{plan.name}</Title>
            <Text type="secondary">
              创建于 {new Date(plan.createdAt).toLocaleString('zh-CN')} · 此为分享视图（只读）
            </Text>
          </div>
        }
      />
    </div>
  );
}
