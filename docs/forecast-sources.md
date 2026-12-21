# 24 个 GitHub 项目的源码笔记

筛选标准为有可定位的实现、与当前算法直接相关、能在本项目独立复核。彩票应用提供问题实例，通用库提供验证方法。没有执行外部项目或采信作者自报的胜率。以下链接固定到本次阅读的提交。

1. [alf1ei/lottery-backtest](https://github.com/alf1ei/lottery-backtest/blob/951ec314e4d6bba0ada007d863f10e29d0212930/src/lottery_backtest/backtest.py#L13-L35)　每期只把截止前的主区、副区交给策略，再核对当期。沿用逐期前推，独立计算随机理论值。
2. [feibang191/dlt-lottery-analyzer](https://github.com/feibang191/dlt-lottery-analyzer/blob/2dafce1a590adb971e01201b3bff0b064f998a6f/src/backtest/engine.py#L54-L81)　特征和实测行分离。按开奖期切分，不随机打散训练数据。
3. [ZJJ-NB/lottery-analyzer](https://github.com/ZJJ-NB/lottery-analyzer/blob/1ded5d65e6ba31a37d9e08b5b45e58b32b54f087/src/constraints.py#L38-L63)　把数量、范围、重复列作硬约束。奇偶与和值只供观察，不剔除合法组合。
4. [kaixings/lottery-app](https://github.com/kaixings/lottery-app/blob/e42f8ebca8af3df00300f1ae1f60aa0927b7839b/internal/algorithm/dlt_frequency.go#L55-L77)　前区按固定组宽向前取号，后区错位。将少重叠思路扩展到所有分区和按位玩法，另处理回绕。
5. [KittenCN/predict_Lottery_ticket](https://github.com/KittenCN/predict_Lottery_ticket/blob/6cf60bb730e78e5e77ab0fdcd151fced9f19385a/src/preprocessing.py#L42-L67)　把前一段窗口和下一行配对。沿用这一边界，不引入模型训练依赖。
6. [zxz0119/lottery-ai-simulator](https://github.com/zxz0119/lottery-ai-simulator/blob/61f48129c8fcef655746023ef76556a303e67e7a/src/lottery_sim/analysis/stability.py#L32-L64)　按时间段及种子检查稳定性。分前后段报告，不只看整段最高值。
7. [yaotzin1/lotto-agent](https://github.com/yaotzin1/lotto-agent/blob/e723abcf8febb24d6ff9c94b7abfe416640c9081/src/Service/StatisticalOptimizerService.php#L810-L855)　先检查池容量和可行性，再处理覆盖。使用覆盖上限作为硬测试，不引入人为形态约束。
8. [cpjust/Lotto](https://github.com/cpjust/Lotto/blob/fe9d9c5f15bb600d0a97a24d9b76cb13eeb277d8/make-wheel.py#L53-L75)　把组合模板和具体号码映射分开。直接在排名下标上构造组合，最后映射到号码。
9. [Roger-Wu/lottery-problem-verifier](https://github.com/Roger-Wu/lottery-problem-verifier/blob/98b671d67c22baac20409ddbfc42ef55a7ad3b2d/src/lottery_problem_verifier.py#L24-L79)　分开统计未覆盖、覆盖次数和号码使用次数。此处度量分区号码覆盖，不等同于覆盖中奖组合。
10. [ahbencat/futurefortune](https://github.com/ahbencat/futurefortune/blob/53ea87a27ac4cc8635a75cc9b6a4fb48ee7e79e1/scripts/derive_p3.py#L23-L30)　排列三数据可取排列五的前三位。两个游戏分别报告，不当作相互独立的重复验证。
11. [scikit-learn/scikit-learn](https://github.com/scikit-learn/scikit-learn/blob/3426b1c6a974eff135d8a36291f96203fad0a4db/sklearn/model_selection/_split.py#L1284-L1305)　按时间顺序控制训练截止和间隔。仅使用当期以前的 100 期。
12. [Nixtla/statsforecast](https://github.com/Nixtla/statsforecast/blob/b395c419930c3e6530e9b284de9b1112b5fd6f16/python/statsforecast/core.py#L262-L303)　按预测步长和起点推进。每次向前一期，每个模型在相同期号评分。
13. [sktime/sktime](https://github.com/sktime/sktime/blob/17a4a7ffdc28b2d996ad269904bd29754b8df560/sktime/split/slidingwindow.py#L95-L114)　窗口宽度和移动步长分开设置。沿用固定宽度，避免不同样本量影响比较。
14. [unit8co/darts](https://github.com/unit8co/darts/blob/7c0c46aa0bd103441c07b1e9f2053c72601dfa5c/darts/models/forecasting/forecasting_model.py#L690-L730)　历史预测明确区分步长、重训和输出点。每期重新计算信号，只评估下一期。
15. [online-ml/river](https://github.com/online-ml/river/blob/2e7854482cb719230c20e95b4a3de61a52cd99b8/river/evaluate/progressive_validation.py#L163-L188)　先预测再计分再学习。候选自适应模型只用已揭晓的结果更新权重。
16. [statsmodels/statsmodels](https://github.com/statsmodels/statsmodels/blob/d513e0059f96291f10d5cdf5492d59484670f087/statsmodels/tsa/holtwinters/model.py#L1423-L1455)　指数平滑用上一状态和最新观察更新。比较不同衰减速度，避免事后选窗口。
17. [skforecast/skforecast](https://github.com/skforecast/skforecast/blob/dd723a1e92ecfb476829ad49ac84179cf3c8a945/skforecast/model_selection/_split.py#L1161-L1186)　区分固定和扩展训练区间，显式定义验证起点。每个玩法固定同一历史末段。
18. [Nixtla/mlforecast](https://github.com/Nixtla/mlforecast/blob/3080e2fa49e6999a6c41fb7628e276035c711500/mlforecast/core.py#L1269-L1293)　区分滞后特征变换和未来目标。逐区构造频率、近期和上次出现信号。
19. [awslabs/gluonts](https://github.com/awslabs/gluonts/blob/28fc169753f3f61c6a6d2e7d4cc45181362128e8/src/gluonts/evaluation/backtest.py#L70-L85)　从序列尾部留出目标段，预测输入不含目标。保留最后 20% 作历史复核。
20. [jmschrei/apricot](https://github.com/jmschrei/apricot/blob/962f597a57fcb880a3b19befa7a3eebccc6b5228/apricot/functions/maxCoverage.py#L23-L44)　覆盖达到阈值后边际增益封顶。新号码优先，同一分区不反复占用相同名额。
21. [decile-team/submodlib](https://github.com/decile-team/submodlib/blob/72ae33a1ead9761e7240c2e095873047339ada7c/cpp/submod/DisparitySum.cpp#L135-L165)　对集合新增项计算与已选项的差异。超过号码池容量后重排，减少整组重复。
22. [google/or-tools](https://github.com/google/or-tools/blob/37bafb65c9f3c1a8f93abffa7f4228a525f9248a/examples/contrib/set_covering.py#L57-L72)　将覆盖条件显式写成约束。本项目固定注数，直接用排列构造，无需求解器。
23. [scipy/scipy](https://github.com/scipy/scipy/blob/cb9e4510a262ce050e22f8c424e0dd0db18e9ca9/scipy/stats/_resampling.py#L217-L238)　对同一组观察共用重采样索引。先按期做差，整块重抽，保留同期开奖内的关联。
24. [bashtage/arch](https://github.com/bashtage/arch/blob/07f80355ee61100a50ed6eea620959a15e30ce9c/arch/bootstrap/multiple_comparison.py#L962-L988)　以共同基准计算多个模型的损失差。采用保守的多重比较门槛，未照搬 SPA 检验。

另核对的测试

- [alf1ei/lottery-backtest 测试](https://github.com/alf1ei/lottery-backtest/blob/951ec314e4d6bba0ada007d863f10e29d0212930/tests/test_rules.py#L17-L35)
- [yaotzin1/lotto-agent 测试](https://github.com/yaotzin1/lotto-agent/blob/e723abcf8febb24d6ff9c94b7abfe416640c9081/tests/Unit/Service/StatisticalOptimizerServiceTest.php#L168-L189)
- [scikit-learn/scikit-learn 测试](https://github.com/scikit-learn/scikit-learn/blob/3426b1c6a974eff135d8a36291f96203fad0a4db/sklearn/model_selection/tests/test_split.py#L1819-L1840)
